import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';
import {
  listIdSchema,
  folderIdSchema,
  spaceIdSchema,
  taskIdSchema,
  prioritySchema,
  unixTimestampMsSchema,
} from '../../schemas/index.js';

// ── Shared list body fields ───────────────────────────────────────────────────

const listBodyFields = {
  name: z.string().min(1).describe('List name'),
  content: z.string().optional().describe('List description'),
  due_date: unixTimestampMsSchema.describe('Due date (Unix ms)'),
  due_date_time: z.boolean().optional().describe('Include time component in due date'),
  priority: prioritySchema,
  assignee: z.number().int().optional().describe('Assignee user ID'),
  status: z.string().optional().describe('List color/status'),
};

// ── create_list ───────────────────────────────────────────────────────────────

const createListTool: ToolDefinition = {
  name: 'create_list',
  description: 'Create a new folderless list directly in a ClickUp space',
  inputSchema: z.object({ space_id: spaceIdSchema, ...listBodyFields }),
  handler: async (ctx, input) => {
    const { space_id, ...body } = input as { space_id: string } & Record<string, unknown>;
    return ctx.client.request({
      method: 'POST',
      path: '/space/{spaceId}/list',
      pathParams: { spaceId: space_id },
      body,
    });
  },
};

// ── create_list_in_folder ────────────────────────────────────────────────────

const createListInFolderTool: ToolDefinition = {
  name: 'create_list_in_folder',
  description: 'Create a new list inside a ClickUp folder',
  inputSchema: z.object({ folder_id: folderIdSchema, ...listBodyFields }),
  handler: async (ctx, input) => {
    const { folder_id, ...body } = input as { folder_id: string } & Record<string, unknown>;
    return ctx.client.request({
      method: 'POST',
      path: '/folder/{folderId}/list',
      pathParams: { folderId: folder_id },
      body,
    });
  },
};

// ── get_list ──────────────────────────────────────────────────────────────────

const getListTool: ToolDefinition = {
  name: 'get_list',
  description: 'Get details of a ClickUp list by ID',
  inputSchema: z.object({ list_id: listIdSchema }),
  handler: async (ctx, input) => {
    const { list_id } = input as { list_id: string };
    return ctx.client.request({
      method: 'GET',
      path: '/list/{listId}',
      pathParams: { listId: list_id },
    });
  },
};

// ── update_list ───────────────────────────────────────────────────────────────

const updateListTool: ToolDefinition = {
  name: 'update_list',
  description: 'Update a ClickUp list name, description, due date, priority, or assignee',
  inputSchema: z.object({
    list_id: listIdSchema,
    name: z.string().optional().describe('New list name'),
    content: z.string().optional().describe('New list description'),
    due_date: unixTimestampMsSchema.describe('New due date (Unix ms)'),
    due_date_time: z.boolean().optional(),
    priority: prioritySchema,
    assignee: z.string().optional().describe('Assignee user ID string'),
    unset_status: z.boolean().optional().describe('Revert list status to default'),
  }),
  handler: async (ctx, input) => {
    const { list_id, ...body } = input as { list_id: string } & Record<string, unknown>;
    return ctx.client.request({
      method: 'PUT',
      path: '/list/{listId}',
      pathParams: { listId: list_id },
      body,
    });
  },
};

// ── delete_list ───────────────────────────────────────────────────────────────

const deleteListTool: ToolDefinition = {
  name: 'delete_list',
  description: 'Permanently delete a ClickUp list',
  inputSchema: z.object({ list_id: listIdSchema }),
  handler: async (ctx, input) => {
    const { list_id } = input as { list_id: string };
    return ctx.client.request({
      method: 'DELETE',
      path: '/list/{listId}',
      pathParams: { listId: list_id },
    });
  },
};

// ── move_list ─────────────────────────────────────────────────────────────────

const moveListTool: ToolDefinition = {
  name: 'move_list',
  description: 'Move a ClickUp list to a different folder',
  inputSchema: z.object({
    list_id: listIdSchema,
    folder_id: folderIdSchema.describe('Destination folder ID'),
  }),
  handler: async (ctx, input) => {
    const { list_id, folder_id } = input as { list_id: string; folder_id: string };
    return ctx.client.request({
      method: 'POST',
      path: '/folder/{folderId}/list/{listId}',
      pathParams: { folderId: folder_id, listId: list_id },
    });
  },
};

// ── get_list_custom_fields ────────────────────────────────────────────────────

const getListCustomFieldsTool: ToolDefinition = {
  name: 'get_list_custom_fields',
  description: 'Get all custom fields available in a ClickUp list',
  inputSchema: z.object({ list_id: listIdSchema }),
  handler: async (ctx, input) => {
    const { list_id } = input as { list_id: string };
    return ctx.client.request({
      method: 'GET',
      path: '/list/{listId}/field',
      pathParams: { listId: list_id },
    });
  },
};

// ── add_task_to_list ──────────────────────────────────────────────────────────

const addTaskToListTool: ToolDefinition = {
  name: 'add_task_to_list',
  description: 'Add an existing task to an additional ClickUp list (task appears in multiple lists)',
  inputSchema: z.object({ list_id: listIdSchema, task_id: taskIdSchema }),
  handler: async (ctx, input) => {
    const { list_id, task_id } = input as { list_id: string; task_id: string };
    return ctx.client.request({
      method: 'POST',
      path: '/list/{listId}/task/{taskId}',
      pathParams: { listId: list_id, taskId: task_id },
    });
  },
};

// ── remove_task_from_list ─────────────────────────────────────────────────────

const removeTaskFromListTool: ToolDefinition = {
  name: 'remove_task_from_list',
  description: 'Remove a task from a ClickUp list without deleting the task',
  inputSchema: z.object({ list_id: listIdSchema, task_id: taskIdSchema }),
  handler: async (ctx, input) => {
    const { list_id, task_id } = input as { list_id: string; task_id: string };
    return ctx.client.request({
      method: 'DELETE',
      path: '/list/{listId}/task/{taskId}',
      pathParams: { listId: list_id, taskId: task_id },
    });
  },
};

// ── Export ────────────────────────────────────────────────────────────────────

export const listTools: ToolDefinition[] = [
  createListTool,
  createListInFolderTool,
  getListTool,
  updateListTool,
  deleteListTool,
  moveListTool,
  getListCustomFieldsTool,
  addTaskToListTool,
  removeTaskFromListTool,
];
