import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import type { ToolDefinition } from '../definition.js';
import { taskIdSchema, listIdSchema, prioritySchema, unixTimestampMsSchema, fieldIdSchema } from '../../schemas/index.js';

// ── create_task ──────────────────────────────────────────────────────────────

const createTaskSchema = z.object({
  list_id: listIdSchema,
  name: z.string().min(1).describe('Task name'),
  description: z.string().optional().describe('Plain text description'),
  markdown_content: z.string().optional().describe('Markdown description (overrides description)'),
  assignees: z.array(z.number().int()).optional().describe('User IDs to assign'),
  tags: z.array(z.string()).optional().describe('Tag names'),
  status: z.string().optional().describe('Task status'),
  priority: prioritySchema,
  due_date: unixTimestampMsSchema.describe('Due date (Unix ms)'),
  due_date_time: z.boolean().optional().describe('Include time component in due date'),
  start_date: unixTimestampMsSchema.describe('Start date (Unix ms)'),
  start_date_time: z.boolean().optional().describe('Include time component in start date'),
  time_estimate: z.number().int().positive().optional().describe('Time estimate in milliseconds'),
  parent: z.string().optional().describe('Parent task ID (creates subtask)'),
  notify_all: z.boolean().optional().describe('Notify all assignees/watchers'),
  custom_fields: z.array(z.object({ id: z.string(), value: z.unknown() })).optional().describe('Custom field values'),
});

const createTaskTool: ToolDefinition<z.infer<typeof createTaskSchema>> = {
  name: 'create_task',
  description: 'Create a new task in a ClickUp list',
  inputSchema: createTaskSchema,
  handler: async (ctx, input) => {
    const { list_id, ...body } = input;
    return ctx.client.request({
      method: 'POST',
      path: '/list/{listId}/task',
      pathParams: { listId: list_id },
      body,
    });
  },
};

// ── get_task ─────────────────────────────────────────────────────────────────

const getTaskSchema = z.object({
  task_id: taskIdSchema,
  include_subtasks: z.boolean().optional().describe('Include subtasks'),
  include_markdown_description: z.boolean().optional().describe('Return description as Markdown'),
});

const getTaskTool: ToolDefinition<z.infer<typeof getTaskSchema>> = {
  name: 'get_task',
  description: 'Get details of a ClickUp task by ID',
  inputSchema: getTaskSchema,
  handler: async (ctx, input) => {
    const { task_id, ...query } = input;
    return ctx.client.request({
      method: 'GET',
      path: '/task/{taskId}',
      pathParams: { taskId: task_id },
      query,
    });
  },
};

// ── update_task ───────────────────────────────────────────────────────────────

const updateTaskSchema = z.object({
  task_id: taskIdSchema,
  name: z.string().optional().describe('New task name'),
  description: z.string().optional().describe('New description (use " " to clear)'),
  markdown_content: z.string().optional().describe('New Markdown description'),
  status: z.string().optional().describe('New status'),
  priority: prioritySchema,
  due_date: unixTimestampMsSchema.describe('New due date (Unix ms)'),
  due_date_time: z.boolean().optional(),
  start_date: unixTimestampMsSchema.describe('New start date (Unix ms)'),
  start_date_time: z.boolean().optional(),
  time_estimate: z.number().int().positive().optional().describe('Time estimate in ms'),
  assignees: z.object({
    add: z.array(z.number().int()).optional(),
    rem: z.array(z.number().int()).optional(),
  }).optional().describe('Add or remove assignees'),
  archived: z.boolean().optional().describe('Archive/unarchive task'),
  parent: z.string().optional().describe('Move to new parent task ID'),
});

const updateTaskTool: ToolDefinition<z.infer<typeof updateTaskSchema>> = {
  name: 'update_task',
  description: 'Update an existing ClickUp task',
  inputSchema: updateTaskSchema,
  handler: async (ctx, input) => {
    const { task_id, ...body } = input;
    return ctx.client.request({
      method: 'PUT',
      path: '/task/{taskId}',
      pathParams: { taskId: task_id },
      body,
    });
  },
};

// ── delete_task ───────────────────────────────────────────────────────────────

const deleteTaskSchema = z.object({
  task_id: taskIdSchema,
});

const deleteTaskTool: ToolDefinition<z.infer<typeof deleteTaskSchema>> = {
  name: 'delete_task',
  description: 'Permanently delete a ClickUp task',
  inputSchema: deleteTaskSchema,
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'DELETE',
      path: '/task/{taskId}',
      pathParams: { taskId: input.task_id },
    });
  },
};

// ── duplicate_task ────────────────────────────────────────────────────────────

const duplicateTaskSchema = z.object({
  task_id: taskIdSchema,
  list_id: listIdSchema.describe('Destination list ID (defaults to same list if omitted)').optional(),
});

const duplicateTaskTool: ToolDefinition<z.infer<typeof duplicateTaskSchema>> = {
  name: 'duplicate_task',
  description: 'Duplicate a task, optionally placing the copy in a different list',
  inputSchema: duplicateTaskSchema,
  handler: async (ctx, input) => {
    const source = await ctx.client.request<{
      id: string; name: string; description?: string; markdown_content?: string;
      status: { status: string }; priority: { id: string } | null;
      assignees: Array<{ id: number }>; tags: Array<{ name: string }>;
      due_date: string | null; start_date: string | null; time_estimate: number | null;
      parent?: string | null; list: { id: string }; points?: number | null;
    }>({
      method: 'GET',
      path: '/task/{taskId}',
      pathParams: { taskId: input.task_id },
    });

    const destListId = input.list_id ?? source.list.id;
    return ctx.client.request({
      method: 'POST',
      path: '/list/{listId}/task',
      pathParams: { listId: destListId },
      body: {
        name: `${source.name} (copy)`,
        description: source.description,
        status: source.status.status,
        priority: source.priority ? parseInt(source.priority.id, 10) : null,
        assignees: source.assignees.map((a) => a.id),
        tags: source.tags.map((t) => t.name),
        due_date: source.due_date ? parseInt(source.due_date, 10) : undefined,
        start_date: source.start_date ? parseInt(source.start_date, 10) : undefined,
        time_estimate: source.time_estimate ?? undefined,
        parent: source.parent ?? undefined,
        points: source.points ?? undefined,
      },
    });
  },
};

// ── move_task ─────────────────────────────────────────────────────────────────

const moveTaskSchema = z.object({
  task_id: taskIdSchema,
  list_id: listIdSchema.describe('Destination list ID'),
  workspace_id: z.string().optional().describe('Workspace ID (defaults to configured CLICKUP_TEAM_ID)'),
});

const moveTaskTool: ToolDefinition<z.infer<typeof moveTaskSchema>> = {
  name: 'move_task',
  description: 'Move a task to a different list',
  inputSchema: moveTaskSchema,
  handler: async (ctx, input) => {
    const workspaceId = input.workspace_id ?? ctx.client.teamId;
    return ctx.client.request({
      method: 'PUT',
      path: '/workspaces/{workspaceId}/tasks/{taskId}/home_list/{listId}',
      pathParams: { workspaceId, taskId: input.task_id, listId: input.list_id },
      apiVersion: 'v3',
    });
  },
};

// ── get_task_comments ─────────────────────────────────────────────────────────

const getTaskCommentsSchema = z.object({
  task_id: taskIdSchema,
  start: z.number().int().optional().describe('Comment ID to start from (pagination)'),
  start_id: z.string().optional().describe('Comment ID to start from (alternative pagination)'),
});

const getTaskCommentsTool: ToolDefinition<z.infer<typeof getTaskCommentsSchema>> = {
  name: 'get_task_comments',
  description: 'Get all comments on a ClickUp task',
  inputSchema: getTaskCommentsSchema,
  handler: async (ctx, input) => {
    const { task_id, ...query } = input;
    return ctx.client.request({
      method: 'GET',
      path: '/task/{taskId}/comment',
      pathParams: { taskId: task_id },
      query,
    });
  },
};

// ── create_task_comment ───────────────────────────────────────────────────────

const createTaskCommentSchema = z.object({
  task_id: taskIdSchema,
  comment_text: z.string().min(1).describe('Comment content'),
  assignee: z.number().int().optional().describe('User ID to assign comment to'),
  notify_all: z.boolean().default(false).describe('Notify all task members'),
});

const createTaskCommentTool: ToolDefinition<z.infer<typeof createTaskCommentSchema>> = {
  name: 'create_task_comment',
  description: 'Add a comment to a ClickUp task',
  inputSchema: createTaskCommentSchema,
  handler: async (ctx, input) => {
    const { task_id, ...body } = input;
    return ctx.client.request({
      method: 'POST',
      path: '/task/{taskId}/comment',
      pathParams: { taskId: task_id },
      body,
    });
  },
};

// ── add_tag_to_task ───────────────────────────────────────────────────────────

const addTagToTaskSchema = z.object({
  task_id: taskIdSchema,
  tag_name: z.string().min(1).describe('Tag name to add'),
});

const addTagToTaskTool: ToolDefinition<z.infer<typeof addTagToTaskSchema>> = {
  name: 'add_tag_to_task',
  description: 'Add a tag to a ClickUp task',
  inputSchema: addTagToTaskSchema,
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'POST',
      path: '/task/{taskId}/tag/{tagName}',
      pathParams: { taskId: input.task_id, tagName: input.tag_name },
    });
  },
};

// ── remove_tag_from_task ──────────────────────────────────────────────────────

const removeTagFromTaskSchema = z.object({
  task_id: taskIdSchema,
  tag_name: z.string().min(1).describe('Tag name to remove'),
});

const removeTagFromTaskTool: ToolDefinition<z.infer<typeof removeTagFromTaskSchema>> = {
  name: 'remove_tag_from_task',
  description: 'Remove a tag from a ClickUp task',
  inputSchema: removeTagFromTaskSchema,
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'DELETE',
      path: '/task/{taskId}/tag/{tagName}',
      pathParams: { taskId: input.task_id, tagName: input.tag_name },
    });
  },
};

// ── add_task_link ─────────────────────────────────────────────────────────────

const addTaskLinkSchema = z.object({
  task_id: taskIdSchema,
  links_to: z.string().min(1).describe('Task ID to link to'),
});

const addTaskLinkTool: ToolDefinition<z.infer<typeof addTaskLinkSchema>> = {
  name: 'add_task_link',
  description: 'Create a dependency link between two ClickUp tasks',
  inputSchema: addTaskLinkSchema,
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'POST',
      path: '/task/{taskId}/link/{linksTo}',
      pathParams: { taskId: input.task_id, linksTo: input.links_to },
    });
  },
};

// ── delete_task_link ──────────────────────────────────────────────────────────

const deleteTaskLinkSchema = z.object({
  task_id: taskIdSchema,
  links_to: z.string().min(1).describe('Linked task ID to remove'),
});

const deleteTaskLinkTool: ToolDefinition<z.infer<typeof deleteTaskLinkSchema>> = {
  name: 'delete_task_link',
  description: 'Remove a dependency link between two ClickUp tasks',
  inputSchema: deleteTaskLinkSchema,
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'DELETE',
      path: '/task/{taskId}/link/{linksTo}',
      pathParams: { taskId: input.task_id, linksTo: input.links_to },
    });
  },
};

// ── get_task_links ────────────────────────────────────────────────────────────

const getTaskLinksSchema = z.object({
  task_id: taskIdSchema,
});

const getTaskLinksTool: ToolDefinition<z.infer<typeof getTaskLinksSchema>> = {
  name: 'get_task_links',
  description: 'Get all dependency links for a ClickUp task',
  inputSchema: getTaskLinksSchema,
  handler: async (ctx, input) => {
    const task = await ctx.client.request<{ id: string; linked_tasks?: unknown[] }>({
      method: 'GET',
      path: '/task/{taskId}',
      pathParams: { taskId: input.task_id },
    });
    return { task_id: task.id, linked_tasks: task.linked_tasks ?? [] };
  },
};

// ── attach_task_file ──────────────────────────────────────────────────────────

const attachTaskFileSchema = z.object({
  task_id: taskIdSchema,
  file_path: z.string().min(1).describe('Local absolute path to the file to attach'),
  attachment_name: z.string().optional().describe('Override filename shown in ClickUp'),
});

const attachTaskFileTool: ToolDefinition<z.infer<typeof attachTaskFileSchema>> = {
  name: 'attach_task_file',
  description: 'Attach a local file to a ClickUp task',
  inputSchema: attachTaskFileSchema,
  handler: async (ctx, input) => {
    const fileContent = await readFile(input.file_path);
    const filename = input.attachment_name ?? input.file_path.split('/').pop() ?? 'attachment';

    const form = new FormData();
    form.append('attachment', new Blob([fileContent]), filename);

    const url = `https://api.clickup.com/api/v2/task/${encodeURIComponent(input.task_id)}/attachment`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: ctx.client.authHeader },
      body: form,
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as Record<string, unknown>;
      const message = typeof body['err'] === 'string' ? body['err'] : `HTTP ${response.status}`;
      throw new Error(`Failed to attach file: ${message}`);
    }

    return response.json();
  },
};

// ── set_task_custom_field ─────────────────────────────────────────────────────

const setTaskCustomFieldSchema = z.object({
  task_id: taskIdSchema,
  field_id: fieldIdSchema,
  value: z.unknown().describe('Custom field value (type depends on field type)'),
});

const setTaskCustomFieldTool: ToolDefinition<z.infer<typeof setTaskCustomFieldSchema>> = {
  name: 'set_task_custom_field',
  description: 'Set a custom field value on a ClickUp task',
  inputSchema: setTaskCustomFieldSchema,
  handler: async (ctx, input) => {
    return ctx.client.request({
      method: 'POST',
      path: '/task/{taskId}/field/{fieldId}',
      pathParams: { taskId: input.task_id, fieldId: input.field_id },
      body: { value: input.value },
    });
  },
};

// ── Export ────────────────────────────────────────────────────────────────────

export const taskTools: ToolDefinition[] = [
  createTaskTool,
  getTaskTool,
  updateTaskTool,
  deleteTaskTool,
  duplicateTaskTool,
  moveTaskTool,
  getTaskCommentsTool,
  createTaskCommentTool,
  addTagToTaskTool,
  removeTagFromTaskTool,
  addTaskLinkTool,
  deleteTaskLinkTool,
  getTaskLinksTool,
  attachTaskFileTool,
  setTaskCustomFieldTool,
];
