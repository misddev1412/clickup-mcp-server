import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';
import { taskIdSchema, checklistIdSchema, checklistItemIdSchema } from '../../schemas/index.js';

const createChecklistTool: ToolDefinition = {
  name: 'create_checklist',
  description: 'Create a new checklist on a ClickUp task',
  inputSchema: z.object({
    task_id: taskIdSchema,
    name: z.string().min(1).describe('Checklist name'),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'POST',
      path: '/task/{taskId}/checklist',
      pathParams: { taskId: input.task_id },
      body: { name: input.name },
    }),
};

const editChecklistTool: ToolDefinition = {
  name: 'edit_checklist',
  description: 'Rename a checklist or change its position',
  inputSchema: z.object({
    checklist_id: checklistIdSchema,
    name: z.string().optional().describe('New checklist name'),
    position: z.number().int().min(0).optional().describe('New position (0-indexed)'),
  }),
  handler: async (ctx, input) => {
    const { checklist_id, ...body } = input;
    return ctx.client.request({
      method: 'PUT',
      path: '/checklist/{checklistId}',
      pathParams: { checklistId: checklist_id },
      body,
    });
  },
};

const deleteChecklistTool: ToolDefinition = {
  name: 'delete_checklist',
  description: 'Delete a checklist from a task',
  inputSchema: z.object({ checklist_id: checklistIdSchema }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'DELETE',
      path: '/checklist/{checklistId}',
      pathParams: { checklistId: input.checklist_id },
    }),
};

const createChecklistItemTool: ToolDefinition = {
  name: 'create_checklist_item',
  description: 'Add an item to a ClickUp checklist',
  inputSchema: z.object({
    checklist_id: checklistIdSchema,
    name: z.string().min(1).describe('Item text'),
    assignee: z.number().int().optional().describe('Assignee user ID'),
  }),
  handler: async (ctx, input) => {
    const { checklist_id, ...body } = input;
    return ctx.client.request({
      method: 'POST',
      path: '/checklist/{checklistId}/checklist_item',
      pathParams: { checklistId: checklist_id },
      body,
    });
  },
};

const editChecklistItemTool: ToolDefinition = {
  name: 'edit_checklist_item',
  description: 'Update a checklist item (name, resolved status, assignee)',
  inputSchema: z.object({
    checklist_id: checklistIdSchema,
    checklist_item_id: checklistItemIdSchema,
    name: z.string().optional().describe('New item text'),
    assignee: z.number().int().nullable().optional().describe('Assignee user ID (null to clear)'),
    resolved: z.boolean().optional().describe('Mark item as resolved/unresolved'),
    parent: z.string().nullable().optional().describe('Parent item ID (for nesting)'),
  }),
  handler: async (ctx, input) => {
    const { checklist_id, checklist_item_id, ...body } = input;
    return ctx.client.request({
      method: 'PUT',
      path: '/checklist/{checklistId}/checklist_item/{checklistItemId}',
      pathParams: { checklistId: checklist_id, checklistItemId: checklist_item_id },
      body,
    });
  },
};

const deleteChecklistItemTool: ToolDefinition = {
  name: 'delete_checklist_item',
  description: 'Delete an item from a checklist',
  inputSchema: z.object({
    checklist_id: checklistIdSchema,
    checklist_item_id: checklistItemIdSchema,
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'DELETE',
      path: '/checklist/{checklistId}/checklist_item/{checklistItemId}',
      pathParams: { checklistId: input.checklist_id, checklistItemId: input.checklist_item_id },
    }),
};

export const checklistTools: ToolDefinition[] = [
  createChecklistTool,
  editChecklistTool,
  deleteChecklistTool,
  createChecklistItemTool,
  editChecklistItemTool,
  deleteChecklistItemTool,
];
