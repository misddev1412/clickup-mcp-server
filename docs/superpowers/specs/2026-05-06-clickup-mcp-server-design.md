# ClickUp MCP Server — Design Spec

**Date:** 2026-05-06
**Status:** Approved (pending written-spec review)
**Owner:** thinh.nguyen@onpoint.vn
**Package:** `@misddev1412/clickup-mcp-server`

## 1. Goal

Build a community-distributable MCP (Model Context Protocol) server that exposes the ClickUp REST API as 65 typed tools usable by Claude Desktop, Claude Code, and any other MCP-compatible client over stdio. Functional parity target: `taazkareem/clickup-mcp-server`. Distribution target: npm, runnable via `npx` with two env vars (`CLICKUP_API_KEY`, `CLICKUP_TEAM_ID`).

Non-goals:
- HTTP/SSE transport (stdio only for v1)
- License gating / premium tiers — all tools free and open-source
- Auto-generated tool definitions from OpenAPI — handcrafted for better UX

## 2. Stack & Constraints

| Concern | Choice | Rationale |
|---|---|---|
| Language | TypeScript (strict) | Type safety across 64 tools; matches reference repo |
| Runtime | Node.js ≥ 18 | Native `fetch`, no axios dependency |
| MCP SDK | `@modelcontextprotocol/sdk` | Official SDK, stdio transport built-in |
| Validation | `zod` | Runtime validation for tool inputs + env |
| Tests | `vitest` + `msw` | Fast, ESM-native; MSW for HTTP mocking |
| Build | `tsup` | Single ESM bundle, esbuild-fast |
| Lint | `eslint` + `@typescript-eslint` | Standard |
| License | MIT | OSS-friendly |
| Distribution | npm (`@misddev1412/clickup-mcp-server`) | `npx` install path for community |

## 3. Architecture

### 3.1 Module Layout

```
src/
├── index.ts                  # Entry: parse env, init server, register tools
├── server.ts                 # MCP server setup + StdioServerTransport
├── client/
│   ├── http.ts               # ClickUpClient (auth, path/query, JSON)
│   ├── rate-limit.ts         # Token-bucket limiter (default 100 req/min)
│   ├── retry.ts              # Retry policy (429 + 5xx, exp backoff)
│   └── errors.ts             # ClickUpError + HTTP-status mapping
├── tools/
│   ├── tasks/                # 15 tools: CRUD, comments, tags, links, files, custom fields
│   ├── tasks/bulk/           # 4 tools: create/update/delete/move bulk
│   ├── lists/                # 9 tools
│   ├── folders/              # 5 tools
│   ├── spaces/               # 4 tools (workspace hierarchy + members)
│   ├── tags/                 # 4 tools (space tags)
│   ├── time-tracking/        # 7 tools
│   ├── checklists/           # 6 tools
│   ├── docs/                 # 7 tools (uses ClickUp API v3)
│   ├── chat/                 # 4 tools (uses ClickUp API v3)
│   └── index.ts              # Aggregates all ToolDefinition[]
├── schemas/                  # Shared zod schemas (TaskId, ListId, ...)
├── types/                    # TS types from ClickUp API responses
└── utils/
    ├── id-resolver.ts        # name → id lookup with in-memory TTL cache
    └── logger.ts             # stderr structured logger
tests/
├── client/                   # http, retry, rate-limit
├── tools/                    # one *.test.ts per tool group
├── server/                   # startup, env validation
└── helpers/                  # MSW setup, fixtures
```

### 3.2 Tool Definition Contract

Every tool exports a `ToolDefinition`:

```ts
interface ToolDefinition<I = unknown, O = unknown> {
  name: string;                       // e.g. "create_task"
  description: string;                // user-facing, drives LLM tool selection
  inputSchema: z.ZodType<I>;          // validated before handler runs
  handler: (ctx: ToolContext, input: I) => Promise<O>;
}

interface ToolContext {
  client: ClickUpClient;
  resolver: IdResolver;
  logger: Logger;
}
```

Tool handlers are pure functions over `(ctx, input)` — `ClickUpClient` is dependency-injected, enabling MSW-based unit tests without network.

### 3.3 ID Resolution

Many ClickUp endpoints take numeric IDs (list, folder, space, task). Users typically know names. Tools accept either via discriminated union:

```ts
type ListRef =
  | { type: 'id'; listId: string }
  | { type: 'name'; listName: string; spaceId?: string };
```

`IdResolver` walks the workspace hierarchy (cached for 60s) to map names → IDs. Ambiguous names raise `AmbiguousNameError` listing all matches; the LLM is expected to disambiguate by space/folder.

## 4. ClickUp HTTP Client

### 4.1 Surface

```ts
class ClickUpClient {
  constructor(opts: { apiKey: string; teamId: string; fetchImpl?: typeof fetch; rateLimitRpm?: number });
  request<T>(spec: {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    path: string;                    // "/list/{listId}/task"
    pathParams?: Record<string, string>;
    query?: Record<string, unknown>;
    body?: unknown;
    apiVersion?: 'v2' | 'v3';        // default v2
  }): Promise<T>;
}
```

### 4.2 Auth

- Header: `Authorization: <CLICKUP_API_KEY>` (raw token, no `Bearer`)
- Base URLs:
  - v2: `https://api.clickup.com/api/v2`
  - v3: `https://api.clickup.com/api/v3` (used for Docs and Chat)
- `team_Id` (workspace ID) interpolated into path templates that need it (e.g. `/team/{teamId}/space`).

### 4.3 Retry & Rate Limiting

- **Token bucket** (`client/rate-limit.ts`): default 100 req/min, refills continuously, configurable via `CLICKUP_RATE_LIMIT_RPM`. `request()` awaits a token before sending.
- **429 Too Many Requests**: read `Retry-After` (seconds), wait, retry — up to 3 attempts.
- **5xx**: exponential backoff at 250ms / 500ms / 1000ms — up to 3 attempts.
- **Other 4xx**: no retry, throw `ClickUpError` immediately.

### 4.4 Error Handling

```ts
class ClickUpError extends Error {
  status: number;
  clickupCode?: string;         // body.ECODE if present
  requestPath: string;
}
```

Status → user-facing message:
| Status | Message |
|---|---|
| 401 | "Invalid CLICKUP_API_KEY — check your personal token in ClickUp settings" |
| 403 | "Token lacks permission for {path}" |
| 404 | "Resource not found: {path}" |
| 429 (after retries) | "Rate limit exceeded — retry budget exhausted" |
| 5xx (after retries) | "ClickUp upstream error ({status}): {body.err}" |
| Other 4xx | Bubble `body.err` + `body.ECODE` |

## 5. Tool Catalog (65 tools)

### Tasks (15) — `tools/tasks/`
`create_task`, `get_task`, `update_task`, `delete_task`, `duplicate_task`, `move_task`, `get_task_comments`, `create_task_comment`, `add_tag_to_task`, `remove_tag_from_task`, `add_task_link`, `delete_task_link`, `get_task_links`, `attach_task_file`, `set_task_custom_field`

### Bulk Tasks (4) — `tools/tasks/bulk/`
`create_bulk_tasks`, `update_bulk_tasks`, `delete_bulk_tasks`, `move_bulk_tasks`

### Lists (9) — `tools/lists/`
`create_list`, `create_list_in_folder`, `get_list`, `update_list`, `delete_list`, `move_list`, `get_list_custom_fields`, `add_task_to_list`, `remove_task_from_list`

### Folders (5) — `tools/folders/`
`create_folder`, `get_folder`, `update_folder`, `delete_folder`, `move_folder`

### Spaces & Workspace (4) — `tools/spaces/`
`get_workspace_hierarchy`, `get_workspace_tasks`, `get_workspace_members`, `find_member_by_name`

### Tags (4) — `tools/tags/`
`get_space_tags`, `create_space_tag`, `update_space_tag`, `delete_space_tag`

### Time Tracking (7) — `tools/time-tracking/`
`start_time_tracking`, `stop_time_tracking`, `get_current_time_entry`, `add_time_entry`, `delete_time_entry`, `get_task_time_entries`, `get_workspace_time_entries`

### Checklists (6) — `tools/checklists/`
`create_checklist`, `edit_checklist`, `delete_checklist`, `create_checklist_item`, `edit_checklist_item`, `delete_checklist_item`

### Documents (7) — `tools/docs/` (API v3)
`list_documents`, `get_document`, `create_document`, `list_document_pages`, `get_document_pages`, `create_document_page`, `update_document_page`

### Chat (4) — `tools/chat/` (API v3)
`get_chat_channels`, `create_chat_channel`, `get_chat_messages`, `create_chat_message`

**Total: 65 tools.**

Each tool's `inputSchema` and exact request mapping are derived from ClickUp API docs (https://clickup.com/api) at implementation time and stored alongside the tool source. The implementation plan (next phase) will enumerate these per-tool with endpoint, method, request shape, and response shape.

## 6. Configuration

### 6.1 Environment Variables

| Var | Required | Default | Description |
|---|---|---|---|
| `CLICKUP_API_KEY` | ✅ | — | Personal API token from ClickUp settings |
| `CLICKUP_TEAM_ID` | ✅ | — | Workspace/Team ID (numeric, from ClickUp URL) |
| `CLICKUP_LOG_LEVEL` | — | `info` | `debug` / `info` / `warn` / `error` |
| `CLICKUP_DISABLED_TOOLS` | — | — | Comma list of domains to disable, e.g. `chat,docs` |
| `CLICKUP_RATE_LIMIT_RPM` | — | `100` | Override token-bucket size for higher-tier accounts |

Env parsed via zod at startup; missing required vars → exit 1 with explicit message naming the var.

### 6.2 Startup Sequence (`src/index.ts`)

1. Parse env via zod.
2. Construct `ClickUpClient(apiKey, teamId, rateLimitRpm)`.
3. **Smoke test**: `GET /team/{teamId}` — verifies auth + team ID. Failure → exit 1 with reason.
4. Build tool list, filter out domains listed in `CLICKUP_DISABLED_TOOLS`.
5. Create MCP `Server`, attach `StdioServerTransport`.
6. Register each `ToolDefinition` with handler closure binding `ToolContext`.
7. `server.connect(transport)`.

### 6.3 Client Configuration (Claude Desktop)

```json
{
  "mcpServers": {
    "clickup": {
      "command": "npx",
      "args": ["-y", "@misddev1412/clickup-mcp-server"],
      "env": {
        "CLICKUP_API_KEY": "pk_xxx",
        "CLICKUP_TEAM_ID": "1234567"
      }
    }
  }
}
```

`package.json` declares `bin: { "clickup-mcp-server": "./dist/index.js" }` with shebang.

### 6.4 Logging

- All logs to **stderr** (stdout is reserved for MCP JSON-RPC).
- Format: `[level] ISO-timestamp message {context-json}`.
- Per-tool invocation logged at `info`: `tool=create_task duration_ms=420 status=ok`.
- Tool args **not** logged by default (avoid leaking task content); enable via `CLICKUP_LOG_LEVEL=debug`.

## 7. Testing

### 7.1 Strategy

Unit tests with mocked HTTP via MSW. No real ClickUp calls in CI. Each tool gets ≥2 cases:
1. Happy path — asserts request method/path/body/query and parsed result.
2. Error path — 404/401/422 surfaces correct `ClickUpError`.

Bulk tools add a partial-failure case (some items succeed, some fail).

### 7.2 Coverage

- Lines ≥ 90%, statements ≥ 90%, branches ≥ 80%.
- Every tool handler must have at least one test (enforced by CI script that diffs `tools/**/*.ts` against `tests/tools/*.test.ts`).

### 7.3 CI (`.github/workflows/ci.yml`)

- Matrix: Node 18, 20, 22.
- Steps: `npm ci` → `npm run lint` → `npm test` → `npm run build`.
- Tag push (`v*`): publish to npm using `NPM_TOKEN` secret.

## 8. Repo Structure

```
clickup-mcp-server/
├── src/                       # (Section 3.1)
├── tests/
├── docs/
│   ├── superpowers/specs/     # Design docs (this file)
│   ├── tools.md               # Auto-generated tool reference from inputSchema
│   └── examples.md            # Sample prompts for users
├── .github/workflows/ci.yml
├── package.json
├── tsconfig.json              # strict, target ES2022, module NodeNext
├── tsup.config.ts             # Build → dist/index.js (ESM, single-file)
├── vitest.config.ts
├── eslint.config.js
├── .env.example
├── README.md
└── LICENSE                    # MIT
```

## 9. Release Process

- Conventional commits.
- `changesets` for version bumps and changelog generation.
- npm publish on git tag matching `v*` via GitHub Actions.
- README includes install snippet, env-var table, and a generated tool reference.

## 10. Open Questions

None — all clarified during brainstorming. Implementation plan (next phase) will enumerate per-tool endpoint mappings and dependency order.

## 11. Out of Scope (Future)

- HTTP/SSE transport for self-hosted remote servers.
- Webhook / event-driven tools (subscribe to ClickUp events).
- OAuth flow (currently personal API token only).
- Auto-generated SDK from ClickUp Postman collection.
