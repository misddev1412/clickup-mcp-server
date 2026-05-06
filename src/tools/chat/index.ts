import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';

const channelIdSchema = z.string().min(1).describe('Chat channel ID');

const getChatChannelsTool: ToolDefinition = {
  name: 'get_chat_channels',
  description: 'Get all chat channels in the ClickUp workspace',
  inputSchema: z.object({
    cursor: z.string().optional().describe('Pagination cursor'),
    limit: z.number().int().min(1).max(100).optional().default(50),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'GET',
      path: '/workspaces/{workspaceId}/channels',
      pathParams: { workspaceId: ctx.client.teamId },
      query: input,
      apiVersion: 'v3',
    }),
};

const createChatChannelTool: ToolDefinition = {
  name: 'create_chat_channel',
  description: 'Create a new chat channel in the ClickUp workspace',
  inputSchema: z.object({
    name: z.string().min(1).describe('Channel name'),
    description: z.string().optional().describe('Channel description'),
    visibility: z.enum(['public', 'private']).optional().default('public'),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'POST',
      path: '/workspaces/{workspaceId}/channels',
      pathParams: { workspaceId: ctx.client.teamId },
      body: input,
      apiVersion: 'v3',
    }),
};

const getChatMessagesTool: ToolDefinition = {
  name: 'get_chat_messages',
  description: 'Get messages in a ClickUp chat channel',
  inputSchema: z.object({
    channel_id: channelIdSchema,
    cursor: z.string().optional().describe('Pagination cursor'),
    limit: z.number().int().min(1).max(100).optional().default(50),
  }),
  handler: async (ctx, input) => {
    const { channel_id, ...query } = input;
    return ctx.client.request({
      method: 'GET',
      path: '/workspaces/{workspaceId}/channels/{channelId}/messages',
      pathParams: { workspaceId: ctx.client.teamId, channelId: channel_id },
      query,
      apiVersion: 'v3',
    });
  },
};

const createChatMessageTool: ToolDefinition = {
  name: 'create_chat_message',
  description: 'Send a message to a ClickUp chat channel',
  inputSchema: z.object({
    channel_id: channelIdSchema,
    content: z.string().min(1).describe('Message content (Markdown supported)'),
    content_format: z
      .enum(['text/md', 'text/plain'])
      .optional()
      .default('text/md'),
  }),
  handler: async (ctx, input) => {
    const { channel_id, ...body } = input;
    return ctx.client.request({
      method: 'POST',
      path: '/workspaces/{workspaceId}/channels/{channelId}/messages',
      pathParams: { workspaceId: ctx.client.teamId, channelId: channel_id },
      body,
      apiVersion: 'v3',
    });
  },
};

export const chatTools: ToolDefinition[] = [
  getChatChannelsTool,
  createChatChannelTool,
  getChatMessagesTool,
  createChatMessageTool,
];
