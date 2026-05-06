import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { spaceTools } from '../../src/tools/spaces/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import {
  FAKE_API_KEY,
  FAKE_TEAM_ID,
  FAKE_SPACE_ID,
  FAKE_FOLDER_ID,
  FAKE_LIST_ID,
} from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = spaceTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

// ── get_workspace_hierarchy ───────────────────────────────────────────────────

describe('get_workspace_hierarchy', () => {
  it('fetches spaces then folders and lists per space', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/space`, () =>
        HttpResponse.json({ spaces: [{ id: FAKE_SPACE_ID, name: 'Main Space' }] }),
      ),
      http.get(`${BASE}/space/${FAKE_SPACE_ID}/folder`, () =>
        HttpResponse.json({
          folders: [{ id: FAKE_FOLDER_ID, name: 'Test Folder', lists: [] }],
        }),
      ),
      http.get(`${BASE}/space/${FAKE_SPACE_ID}/list`, () =>
        HttpResponse.json({ lists: [{ id: FAKE_LIST_ID, name: 'Folderless List' }] }),
      ),
    );

    const result = await getTool('get_workspace_hierarchy').handler(makeCtx(), {
      archived: false,
    }) as { spaces: Array<{ id: string; folders: unknown[]; folderless_lists: unknown[] }> };

    expect(result.spaces).toHaveLength(1);
    expect(result.spaces[0].id).toBe(FAKE_SPACE_ID);
    expect(result.spaces[0].folders).toHaveLength(1);
    expect(result.spaces[0].folderless_lists).toHaveLength(1);
  });

  it('returns empty spaces array when workspace is empty', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/space`, () =>
        HttpResponse.json({ spaces: [] }),
      ),
    );
    const result = await getTool('get_workspace_hierarchy').handler(makeCtx(), {}) as {
      spaces: unknown[];
    };
    expect(result.spaces).toHaveLength(0);
  });
});

// ── get_workspace_tasks ───────────────────────────────────────────────────────

describe('get_workspace_tasks', () => {
  it('GETs /team/{teamId}/task', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/task`, () =>
        HttpResponse.json({ tasks: [{ id: 'task1', name: 'Task One' }] }),
      ),
    );
    const result = await getTool('get_workspace_tasks').handler(makeCtx(), {}) as {
      tasks: Array<{ id: string }>;
    };
    expect(result.tasks).toHaveLength(1);
    expect(result.tasks[0].id).toBe('task1');
  });

  it('passes query filters through', async () => {
    let capturedUrl: string | null = null;
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/task`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({ tasks: [] });
      }),
    );
    await getTool('get_workspace_tasks').handler(makeCtx(), {
      include_closed: true,
      order_by: 'due_date',
    });
    expect(capturedUrl).toContain('include_closed=true');
    expect(capturedUrl).toContain('order_by=due_date');
  });
});

// ── get_workspace_members ─────────────────────────────────────────────────────

describe('get_workspace_members', () => {
  it('GETs /team/{teamId}/member', async () => {
    const members = [
      { user: { id: 1, username: 'alice', email: 'alice@example.com' } },
      { user: { id: 2, username: 'bob', email: 'bob@example.com' } },
    ];
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/member`, () => HttpResponse.json({ members })),
    );
    const result = await getTool('get_workspace_members').handler(makeCtx(), {}) as {
      members: typeof members;
    };
    expect(result.members).toHaveLength(2);
  });

  it('returns empty members array for empty workspace', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/member`, () =>
        HttpResponse.json({ members: [] }),
      ),
    );
    const result = await getTool('get_workspace_members').handler(makeCtx(), {}) as {
      members: unknown[];
    };
    expect(result.members).toEqual([]);
  });
});

// ── find_member_by_name ───────────────────────────────────────────────────────

describe('find_member_by_name', () => {
  const members = [
    { user: { id: 1, username: 'Alice Smith', email: 'alice@example.com' } },
    { user: { id: 2, username: 'Bob Jones', email: 'bob@example.com' } },
    { user: { id: 3, username: 'Charlie', email: 'charlie@acme.com' } },
  ];

  it('finds members matching name query (case-insensitive)', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/member`, () => HttpResponse.json({ members })),
    );
    const result = await getTool('find_member_by_name').handler(makeCtx(), {
      query: 'alice',
    }) as { matches: Array<{ id: number }>; total: number };
    expect(result.total).toBe(1);
    expect(result.matches[0].id).toBe(1);
  });

  it('finds members matching email query', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/member`, () => HttpResponse.json({ members })),
    );
    const result = await getTool('find_member_by_name').handler(makeCtx(), {
      query: 'acme.com',
    }) as { matches: Array<{ id: number }>; total: number };
    expect(result.total).toBe(1);
    expect(result.matches[0].id).toBe(3);
  });

  it('returns empty matches when no member found', async () => {
    mswServer.use(
      http.get(`${BASE}/team/${FAKE_TEAM_ID}/member`, () => HttpResponse.json({ members })),
    );
    const result = await getTool('find_member_by_name').handler(makeCtx(), {
      query: 'nobody',
    }) as { matches: unknown[]; total: number };
    expect(result.total).toBe(0);
    expect(result.matches).toEqual([]);
  });
});
