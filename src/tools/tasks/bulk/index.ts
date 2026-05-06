import { z } from 'zod';
import type { ToolDefinition } from '../../definition.js';
import { taskIdSchema, listIdSchema, prioritySchema, unixTimestampMsSchema } from '../../../schemas/index.js';

// ── create_bulk_tasks ─────────────────────────────────────────────────────────

const taskInputSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  assignees: z.array(z.number().int()).optional(),
  tags: z.array(z.string()).optional(),
  status: z.string().optional(),
  priority: prioritySchema,
  due_date: unixTimestampMsSchema,
  start_date: unixTimestampMsSchema,
  time_estimate: z.number().int().positive().optional(),
  parent: z.string().optional(),
});

const createBulkTasksSchema = z.object({
  list_id: listIdSchema.describe('List ID to create tasks in'),
  tasks: z.array(taskInputSchema).min(1).describe('Array of task objects to create'),
});

const createBulkTasksTool: ToolDefinition<z.infer<typeof createBulkTasksSchema>> = {
  name: 'create_bulk_tasks',
  description: 'Create multiple tasks in a ClickUp list at once (runs in parallel)',
  inputSchema: createBulkTasksSchema,
  handler: async (ctx, input) => {
    const results = await Promise.allSettled(
      input.tasks.map((task) =>
        ctx.client.request({
          method: 'POST',
          path: '/list/{listId}/task',
          pathParams: { listId: input.list_id },
          body: task,
        }),
      ),
    );
    return {
      created: results.filter((r) => r.status === 'fulfilled').map((r) => (r as PromiseFulfilledResult<unknown>).value),
      failed: results
        .map((r, i) => ({ index: i, result: r }))
        .filter(({ result }) => result.status === 'rejected')
        .map(({ index, result }) => ({
          index,
          name: input.tasks[index]?.name,
          error: (result as PromiseRejectedResult).reason instanceof Error
            ? (result as PromiseRejectedResult).reason.message
            : String((result as PromiseRejectedResult).reason),
        })),
    };
  },
};

// ── update_bulk_tasks ─────────────────────────────────────────────────────────

const bulkUpdateItemSchema = z.object({
  task_id: taskIdSchema,
  name: z.string().optional(),
  description: z.string().optional(),
  status: z.string().optional(),
  priority: prioritySchema,
  due_date: unixTimestampMsSchema,
  start_date: unixTimestampMsSchema,
  time_estimate: z.number().int().positive().optional(),
  assignees: z.object({
    add: z.array(z.number().int()).optional(),
    rem: z.array(z.number().int()).optional(),
  }).optional(),
  archived: z.boolean().optional(),
});

const updateBulkTasksSchema = z.object({
  updates: z.array(bulkUpdateItemSchema).min(1).describe('Array of {task_id, ...fields} update objects'),
});

const updateBulkTasksTool: ToolDefinition<z.infer<typeof updateBulkTasksSchema>> = {
  name: 'update_bulk_tasks',
  description: 'Update multiple ClickUp tasks at once (runs in parallel)',
  inputSchema: updateBulkTasksSchema,
  handler: async (ctx, input) => {
    const results = await Promise.allSettled(
      input.updates.map(({ task_id, ...body }) =>
        ctx.client.request({
          method: 'PUT',
          path: '/task/{taskId}',
          pathParams: { taskId: task_id },
          body,
        }),
      ),
    );
    return {
      updated: results.filter((r) => r.status === 'fulfilled').map((r) => (r as PromiseFulfilledResult<unknown>).value),
      failed: results
        .map((r, i) => ({ index: i, result: r }))
        .filter(({ result }) => result.status === 'rejected')
        .map(({ index, result }) => ({
          index,
          task_id: input.updates[index]?.task_id,
          error: (result as PromiseRejectedResult).reason instanceof Error
            ? (result as PromiseRejectedResult).reason.message
            : String((result as PromiseRejectedResult).reason),
        })),
    };
  },
};

// ── delete_bulk_tasks ─────────────────────────────────────────────────────────

const deleteBulkTasksSchema = z.object({
  task_ids: z.array(taskIdSchema).min(1).describe('Array of task IDs to delete'),
});

const deleteBulkTasksTool: ToolDefinition<z.infer<typeof deleteBulkTasksSchema>> = {
  name: 'delete_bulk_tasks',
  description: 'Delete multiple ClickUp tasks at once (runs in parallel)',
  inputSchema: deleteBulkTasksSchema,
  handler: async (ctx, input) => {
    const results = await Promise.allSettled(
      input.task_ids.map((taskId) =>
        ctx.client.request({
          method: 'DELETE',
          path: '/task/{taskId}',
          pathParams: { taskId },
        }),
      ),
    );
    return {
      deleted: input.task_ids.filter((_, i) => results[i]?.status === 'fulfilled'),
      failed: results
        .map((r, i) => ({ index: i, result: r }))
        .filter(({ result }) => result.status === 'rejected')
        .map(({ index, result }) => ({
          task_id: input.task_ids[index],
          error: (result as PromiseRejectedResult).reason instanceof Error
            ? (result as PromiseRejectedResult).reason.message
            : String((result as PromiseRejectedResult).reason),
        })),
    };
  },
};

// ── move_bulk_tasks ───────────────────────────────────────────────────────────

const moveBulkTasksSchema = z.object({
  task_ids: z.array(taskIdSchema).min(1).describe('Array of task IDs to move'),
  list_id: listIdSchema.describe('Destination list ID'),
});

const moveBulkTasksTool: ToolDefinition<z.infer<typeof moveBulkTasksSchema>> = {
  name: 'move_bulk_tasks',
  description: 'Move multiple ClickUp tasks to a different list (runs in parallel)',
  inputSchema: moveBulkTasksSchema,
  handler: async (ctx, input) => {
    const results = await Promise.allSettled(
      input.task_ids.map((taskId) =>
        ctx.client.request({
          method: 'PUT',
          path: '/workspaces/{workspaceId}/tasks/{taskId}/home_list/{listId}',
          pathParams: { workspaceId: ctx.client.teamId, taskId, listId: input.list_id },
          apiVersion: 'v3',
        }),
      ),
    );
    return {
      moved: results.filter((r) => r.status === 'fulfilled').map((r) => (r as PromiseFulfilledResult<unknown>).value),
      failed: results
        .map((r, i) => ({ index: i, result: r }))
        .filter(({ result }) => result.status === 'rejected')
        .map(({ index, result }) => ({
          task_id: input.task_ids[index],
          error: (result as PromiseRejectedResult).reason instanceof Error
            ? (result as PromiseRejectedResult).reason.message
            : String((result as PromiseRejectedResult).reason),
        })),
    };
  },
};

// ── Export ────────────────────────────────────────────────────────────────────

export const bulkTaskTools: ToolDefinition[] = [
  createBulkTasksTool as ToolDefinition,
  updateBulkTasksTool as ToolDefinition,
  deleteBulkTasksTool as ToolDefinition,
  moveBulkTasksTool as ToolDefinition,
];
