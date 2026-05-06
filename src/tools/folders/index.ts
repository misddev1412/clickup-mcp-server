import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';
import { folderIdSchema, spaceIdSchema } from '../../schemas/index.js';

// ── create_folder ─────────────────────────────────────────────────────────────

const createFolderTool: ToolDefinition = {
  name: 'create_folder',
  description: 'Create a new folder in a ClickUp space',
  inputSchema: z.object({
    space_id: spaceIdSchema,
    name: z.string().min(1).describe('Folder name'),
    override_statuses: z.boolean().optional().describe('Use custom statuses for this folder'),
  }),
  handler: async (ctx, input) => {
    const { space_id, ...body } = input as { space_id: string } & Record<string, unknown>;
    return ctx.client.request({
      method: 'POST',
      path: '/space/{spaceId}/folder',
      pathParams: { spaceId: space_id },
      body,
    });
  },
};

// ── get_folder ────────────────────────────────────────────────────────────────

const getFolderTool: ToolDefinition = {
  name: 'get_folder',
  description: 'Get details of a ClickUp folder',
  inputSchema: z.object({ folder_id: folderIdSchema }),
  handler: async (ctx, input) => {
    const { folder_id } = input as { folder_id: string };
    return ctx.client.request({
      method: 'GET',
      path: '/folder/{folderId}',
      pathParams: { folderId: folder_id },
    });
  },
};

// ── update_folder ─────────────────────────────────────────────────────────────

const updateFolderTool: ToolDefinition = {
  name: 'update_folder',
  description: 'Rename a ClickUp folder or toggle custom statuses',
  inputSchema: z.object({
    folder_id: folderIdSchema,
    name: z.string().min(1).describe('New folder name'),
    override_statuses: z.boolean().optional().describe('Toggle custom statuses'),
  }),
  handler: async (ctx, input) => {
    const { folder_id, ...body } = input as { folder_id: string } & Record<string, unknown>;
    return ctx.client.request({
      method: 'PUT',
      path: '/folder/{folderId}',
      pathParams: { folderId: folder_id },
      body,
    });
  },
};

// ── delete_folder ─────────────────────────────────────────────────────────────

const deleteFolderTool: ToolDefinition = {
  name: 'delete_folder',
  description: 'Delete a ClickUp folder and all its lists',
  inputSchema: z.object({ folder_id: folderIdSchema }),
  handler: async (ctx, input) => {
    const { folder_id } = input as { folder_id: string };
    return ctx.client.request({
      method: 'DELETE',
      path: '/folder/{folderId}',
      pathParams: { folderId: folder_id },
    });
  },
};

// ── move_folder ───────────────────────────────────────────────────────────────

const moveFolderTool: ToolDefinition = {
  name: 'move_folder',
  description: 'Move a ClickUp folder to a different space',
  inputSchema: z.object({
    folder_id: folderIdSchema,
    space_id: spaceIdSchema.describe('Destination space ID'),
  }),
  handler: async (ctx, input) => {
    const { folder_id, space_id } = input as { folder_id: string; space_id: string };
    return ctx.client.request({
      method: 'POST',
      path: '/space/{spaceId}/folder/{folderId}',
      pathParams: { spaceId: space_id, folderId: folder_id },
    });
  },
};

// ── Export ────────────────────────────────────────────────────────────────────

export const folderTools: ToolDefinition[] = [
  createFolderTool,
  getFolderTool,
  updateFolderTool,
  deleteFolderTool,
  moveFolderTool,
];
