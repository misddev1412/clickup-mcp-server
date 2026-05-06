import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';
import { spaceIdSchema } from '../../schemas/index.js';

// ── Shared ────────────────────────────────────────────────────────────────────

const tagColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .describe('Hex color code (e.g. #ff0000)');

// ── get_space_tags ────────────────────────────────────────────────────────────

const getSpaceTagsTool: ToolDefinition = {
  name: 'get_space_tags',
  description: 'Get all tags in a ClickUp space',
  inputSchema: z.object({ space_id: spaceIdSchema }),
  handler: async (ctx, input) => {
    const { space_id } = input as { space_id: string };
    return ctx.client.request({
      method: 'GET',
      path: '/space/{spaceId}/tag',
      pathParams: { spaceId: space_id },
    });
  },
};

// ── create_space_tag ──────────────────────────────────────────────────────────

const createSpaceTagTool: ToolDefinition = {
  name: 'create_space_tag',
  description: 'Create a new tag in a ClickUp space',
  inputSchema: z.object({
    space_id: spaceIdSchema,
    name: z.string().min(1).describe('Tag name'),
    tag_fg: tagColorSchema.optional().describe('Foreground (text) color'),
    tag_bg: tagColorSchema.optional().describe('Background color'),
  }),
  handler: async (ctx, input) => {
    const { space_id, ...tagFields } = input as {
      space_id: string;
      name: string;
      tag_fg?: string;
      tag_bg?: string;
    };
    return ctx.client.request({
      method: 'POST',
      path: '/space/{spaceId}/tag',
      pathParams: { spaceId: space_id },
      body: { tag: tagFields },
    });
  },
};

// ── update_space_tag ──────────────────────────────────────────────────────────

const updateSpaceTagTool: ToolDefinition = {
  name: 'update_space_tag',
  description: 'Update an existing tag in a ClickUp space',
  inputSchema: z.object({
    space_id: spaceIdSchema,
    tag_name: z.string().min(1).describe('Current tag name (used in URL)'),
    name: z.string().optional().describe('New tag name'),
    tag_fg: tagColorSchema.optional().describe('Foreground (text) color'),
    tag_bg: tagColorSchema.optional().describe('Background color'),
  }),
  handler: async (ctx, input) => {
    const { space_id, tag_name, ...tagFields } = input as {
      space_id: string;
      tag_name: string;
      name?: string;
      tag_fg?: string;
      tag_bg?: string;
    };
    return ctx.client.request({
      method: 'PUT',
      path: '/space/{spaceId}/tag/{tagName}',
      pathParams: { spaceId: space_id, tagName: tag_name },
      body: { tag: tagFields },
    });
  },
};

// ── delete_space_tag ──────────────────────────────────────────────────────────

const deleteSpaceTagTool: ToolDefinition = {
  name: 'delete_space_tag',
  description: 'Delete a tag from a ClickUp space',
  inputSchema: z.object({
    space_id: spaceIdSchema,
    tag_name: z.string().min(1).describe('Tag name to delete'),
  }),
  handler: async (ctx, input) => {
    const { space_id, tag_name } = input as { space_id: string; tag_name: string };
    return ctx.client.request({
      method: 'DELETE',
      path: '/space/{spaceId}/tag/{tagName}',
      pathParams: { spaceId: space_id, tagName: tag_name },
    });
  },
};

// ── Export ────────────────────────────────────────────────────────────────────

export const tagTools: ToolDefinition[] = [
  getSpaceTagsTool,
  createSpaceTagTool,
  updateSpaceTagTool,
  deleteSpaceTagTool,
];
