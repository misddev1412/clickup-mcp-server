import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';
import { unixTimestampMsSchema } from '../../schemas/index.js';

// ── get_workspace_hierarchy ───────────────────────────────────────────────────

const getWorkspaceHierarchyTool: ToolDefinition = {
  name: 'get_workspace_hierarchy',
  description: 'Get the full workspace hierarchy: spaces, folders, and lists',
  inputSchema: z.object({
    archived: z.boolean().optional().default(false).describe('Include archived items'),
  }),
  handler: async (ctx, input) => {
    const { archived } = input as { archived?: boolean };

    const { spaces } = await ctx.client.request<{
      spaces: Array<{ id: string; name: string }>;
    }>({
      method: 'GET',
      path: '/team/{teamId}/space',
      pathParams: { teamId: ctx.client.teamId },
      query: { archived: archived ?? false },
    });

    const spaceDetails = await Promise.all(
      spaces.map(async (space) => {
        const [{ folders }, { lists }] = await Promise.all([
          ctx.client.request<{
            folders: Array<{ id: string; name: string; lists: Array<{ id: string; name: string }> }>;
          }>({
            method: 'GET',
            path: '/space/{spaceId}/folder',
            pathParams: { spaceId: space.id },
            query: { archived: archived ?? false },
          }),
          ctx.client.request<{ lists: Array<{ id: string; name: string }> }>({
            method: 'GET',
            path: '/space/{spaceId}/list',
            pathParams: { spaceId: space.id },
            query: { archived: archived ?? false },
          }),
        ]);
        return { ...space, folders, folderless_lists: lists };
      }),
    );

    return { spaces: spaceDetails };
  },
};

// ── get_workspace_tasks ───────────────────────────────────────────────────────

const getWorkspaceTasksTool: ToolDefinition = {
  name: 'get_workspace_tasks',
  description: 'Get tasks across the workspace with optional filters',
  inputSchema: z.object({
    page: z.number().int().min(0).optional().default(0).describe('Page number (0-based)'),
    order_by: z.enum(['id', 'created', 'updated', 'due_date']).optional().describe('Sort field'),
    reverse: z.boolean().optional().describe('Reverse sort order'),
    include_closed: z.boolean().optional().describe('Include closed tasks'),
    assignees: z.array(z.string()).optional().describe('Filter by assignee user IDs'),
    statuses: z.array(z.string()).optional().describe('Filter by status names'),
    tags: z.array(z.string()).optional().describe('Filter by tag names'),
    due_date_gt: unixTimestampMsSchema.describe('Due after (Unix ms)'),
    due_date_lt: unixTimestampMsSchema.describe('Due before (Unix ms)'),
    date_created_gt: unixTimestampMsSchema.describe('Created after (Unix ms)'),
    date_created_lt: unixTimestampMsSchema.describe('Created before (Unix ms)'),
    date_updated_gt: unixTimestampMsSchema.describe('Updated after (Unix ms)'),
    date_updated_lt: unixTimestampMsSchema.describe('Updated before (Unix ms)'),
  }),
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'GET',
      path: '/team/{teamId}/task',
      pathParams: { teamId: ctx.client.teamId },
      query: input as Record<string, unknown>,
    });
  },
};

// ── get_workspace_members ─────────────────────────────────────────────────────

const getWorkspaceMembersTool: ToolDefinition = {
  name: 'get_workspace_members',
  description: 'Get all members of the ClickUp workspace',
  inputSchema: z.object({}),
  handler: async (ctx) => {
    return ctx.client.request({
      method: 'GET',
      path: '/team/{teamId}/member',
      pathParams: { teamId: ctx.client.teamId },
    });
  },
};

// ── find_member_by_name ───────────────────────────────────────────────────────

const findMemberByNameTool: ToolDefinition = {
  name: 'find_member_by_name',
  description: 'Find a workspace member by name or email (case-insensitive partial match)',
  inputSchema: z.object({
    query: z.string().min(1).describe('Name or email to search for'),
  }),
  handler: async (ctx, input) => {
    const { query } = input as { query: string };

    const { members } = await ctx.client.request<{
      members: Array<{ user: { id: number; username: string; email: string } }>;
    }>({
      method: 'GET',
      path: '/team/{teamId}/member',
      pathParams: { teamId: ctx.client.teamId },
    });

    const q = query.toLowerCase();
    const matches = members.filter(
      (m) =>
        m.user.username.toLowerCase().includes(q) ||
        m.user.email.toLowerCase().includes(q),
    );

    return { matches: matches.map((m) => m.user), total: matches.length };
  },
};

// ── Export ────────────────────────────────────────────────────────────────────

export const spaceTools: ToolDefinition[] = [
  getWorkspaceHierarchyTool,
  getWorkspaceTasksTool,
  getWorkspaceMembersTool,
  findMemberByNameTool,
];
