import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';
import { taskIdSchema, unixTimestampMsSchema } from '../../schemas/index.js';

const startTimeTrackingTool: ToolDefinition = {
  name: 'start_time_tracking',
  description: 'Start a time tracking timer in the workspace',
  inputSchema: z.object({
    task_id: taskIdSchema.optional().describe('Task to associate the timer with'),
    description: z.string().optional().describe('Timer description'),
    billable: z.boolean().optional().describe('Mark time as billable'),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'POST',
      path: '/team/{teamId}/time_entries/start',
      pathParams: { teamId: ctx.client.teamId },
      body: { tid: input.task_id, description: input.description, billable: input.billable },
    }),
};

const stopTimeTrackingTool: ToolDefinition = {
  name: 'stop_time_tracking',
  description: 'Stop the currently running time tracking timer',
  inputSchema: z.object({}),
  handler: async (ctx) =>
    ctx.client.request({
      method: 'POST',
      path: '/team/{teamId}/time_entries/stop',
      pathParams: { teamId: ctx.client.teamId },
    }),
};

const getCurrentTimeEntryTool: ToolDefinition = {
  name: 'get_current_time_entry',
  description: 'Get the currently running time tracking timer',
  inputSchema: z.object({}),
  handler: async (ctx) =>
    ctx.client.request({
      method: 'GET',
      path: '/team/{teamId}/time_entries/current',
      pathParams: { teamId: ctx.client.teamId },
    }),
};

const addTimeEntryTool: ToolDefinition = {
  name: 'add_time_entry',
  description: 'Manually add a time entry to a task',
  inputSchema: z.object({
    task_id: taskIdSchema.optional().describe('Task to log time against'),
    start: z.number().int().positive().describe('Start time (Unix ms)'),
    duration: z.number().int().positive().describe('Duration in milliseconds'),
    description: z.string().optional(),
    billable: z.boolean().optional(),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'POST',
      path: '/team/{teamId}/time_entries',
      pathParams: { teamId: ctx.client.teamId },
      body: { tid: input.task_id, start: input.start, duration: input.duration, description: input.description, billable: input.billable },
    }),
};

const deleteTimeEntryTool: ToolDefinition = {
  name: 'delete_time_entry',
  description: 'Delete a time entry',
  inputSchema: z.object({
    timer_id: z.string().min(1).describe('Time entry ID to delete'),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'DELETE',
      path: '/team/{teamId}/time_entries/{timerId}',
      pathParams: { teamId: ctx.client.teamId, timerId: input.timer_id },
    }),
};

const getTaskTimeEntriesTool: ToolDefinition = {
  name: 'get_task_time_entries',
  description: 'Get all time entries for a specific task',
  inputSchema: z.object({
    task_id: taskIdSchema,
    start_date: unixTimestampMsSchema.describe('Filter: start after (Unix ms)'),
    end_date: unixTimestampMsSchema.describe('Filter: end before (Unix ms)'),
  }),
  handler: async (ctx, input) => {
    const { task_id, ...query } = input;
    return ctx.client.request({
      method: 'GET',
      path: '/task/{taskId}/time',
      pathParams: { taskId: task_id },
      query,
    });
  },
};

const getWorkspaceTimeEntriesTool: ToolDefinition = {
  name: 'get_workspace_time_entries',
  description: 'Get time entries across the workspace with optional filters',
  inputSchema: z.object({
    start_date: unixTimestampMsSchema.describe('Filter: entries after (Unix ms)'),
    end_date: unixTimestampMsSchema.describe('Filter: entries before (Unix ms)'),
    assignee: z.number().int().optional().describe('Filter by user ID'),
    task_id: taskIdSchema.optional().describe('Filter by task ID'),
    include_location_names: z.boolean().optional(),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'GET',
      path: '/team/{teamId}/time_entries',
      pathParams: { teamId: ctx.client.teamId },
      query: input,
    }),
};

export const timeTrackingTools: ToolDefinition[] = [
  startTimeTrackingTool,
  stopTimeTrackingTool,
  getCurrentTimeEntryTool,
  addTimeEntryTool,
  deleteTimeEntryTool,
  getTaskTimeEntriesTool,
  getWorkspaceTimeEntriesTool,
];
