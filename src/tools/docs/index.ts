import { z } from 'zod';
import type { ToolDefinition } from '../definition.js';

const docIdSchema = z.string().min(1).describe('Document ID');
const pageIdSchema = z.string().min(1).describe('Page ID');

const listDocumentsTool: ToolDefinition = {
  name: 'list_documents',
  description: 'List all documents in the ClickUp workspace',
  inputSchema: z.object({
    deleted: z.boolean().optional().describe('Include deleted documents'),
    archived: z.boolean().optional().describe('Include archived documents'),
    limit: z.number().int().min(1).max(100).optional().default(50).describe('Max results per page'),
    next_cursor: z.string().optional().describe('Pagination cursor'),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'GET',
      path: '/workspaces/{workspaceId}/docs',
      pathParams: { workspaceId: ctx.client.teamId },
      query: input,
      apiVersion: 'v3',
    }),
};

const getDocumentTool: ToolDefinition = {
  name: 'get_document',
  description: 'Get details of a ClickUp document',
  inputSchema: z.object({ doc_id: docIdSchema }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'GET',
      path: '/workspaces/{workspaceId}/docs/{docId}',
      pathParams: { workspaceId: ctx.client.teamId, docId: input.doc_id },
      apiVersion: 'v3',
    }),
};

const createDocumentTool: ToolDefinition = {
  name: 'create_document',
  description: 'Create a new document in the ClickUp workspace',
  inputSchema: z.object({
    name: z.string().min(1).describe('Document title'),
    parent: z
      .object({
        id: z.string(),
        type: z.number().int().describe('Parent type: 4=Space, 5=Folder, 6=List, 7=Everything'),
      })
      .optional()
      .describe('Parent location for the document'),
    visibility: z.enum(['public', 'private']).optional().default('private'),
  }),
  handler: async (ctx, input) =>
    ctx.client.request({
      method: 'POST',
      path: '/workspaces/{workspaceId}/docs',
      pathParams: { workspaceId: ctx.client.teamId },
      body: input,
      apiVersion: 'v3',
    }),
};

const listDocumentPagesTool: ToolDefinition = {
  name: 'list_document_pages',
  description: 'List all pages in a ClickUp document',
  inputSchema: z.object({
    doc_id: docIdSchema,
    max_page_depth: z
      .number()
      .int()
      .min(-1)
      .optional()
      .describe('Max nesting depth (-1 = unlimited)'),
  }),
  handler: async (ctx, input) => {
    const { doc_id, ...query } = input;
    return ctx.client.request({
      method: 'GET',
      path: '/workspaces/{workspaceId}/docs/{docId}/pages',
      pathParams: { workspaceId: ctx.client.teamId, docId: doc_id },
      query,
      apiVersion: 'v3',
    });
  },
};

const getDocumentPagesTool: ToolDefinition = {
  name: 'get_document_pages',
  description: 'Get a specific page from a ClickUp document',
  inputSchema: z.object({
    doc_id: docIdSchema,
    page_id: pageIdSchema,
    content_format: z
      .enum(['text/md', 'text/html'])
      .optional()
      .default('text/md')
      .describe('Response content format'),
  }),
  handler: async (ctx, input) => {
    const { doc_id, page_id, ...query } = input;
    return ctx.client.request({
      method: 'GET',
      path: '/workspaces/{workspaceId}/docs/{docId}/pages/{pageId}',
      pathParams: { workspaceId: ctx.client.teamId, docId: doc_id, pageId: page_id },
      query,
      apiVersion: 'v3',
    });
  },
};

const createDocumentPageTool: ToolDefinition = {
  name: 'create_document_page',
  description: 'Create a new page in a ClickUp document',
  inputSchema: z.object({
    doc_id: docIdSchema,
    name: z.string().min(1).describe('Page title'),
    content: z.string().optional().describe('Page content in Markdown'),
    parent_page_id: z.string().optional().describe('Parent page ID for nesting'),
  }),
  handler: async (ctx, input) => {
    const { doc_id, ...body } = input;
    return ctx.client.request({
      method: 'POST',
      path: '/workspaces/{workspaceId}/docs/{docId}/pages',
      pathParams: { workspaceId: ctx.client.teamId, docId: doc_id },
      body,
      apiVersion: 'v3',
    });
  },
};

const updateDocumentPageTool: ToolDefinition = {
  name: 'update_document_page',
  description: 'Update the content or title of a page in a ClickUp document',
  inputSchema: z.object({
    doc_id: docIdSchema,
    page_id: pageIdSchema,
    name: z.string().optional().describe('New page title'),
    content: z.string().optional().describe('New page content in Markdown'),
    content_edit_mode: z
      .enum(['replace', 'append', 'prepend'])
      .optional()
      .default('replace'),
    content_format: z
      .enum(['text/md', 'text/html'])
      .optional()
      .default('text/md'),
  }),
  handler: async (ctx, input) => {
    const { doc_id, page_id, ...body } = input;
    return ctx.client.request({
      method: 'PUT',
      path: '/workspaces/{workspaceId}/docs/{docId}/pages/{pageId}',
      pathParams: { workspaceId: ctx.client.teamId, docId: doc_id, pageId: page_id },
      body,
      apiVersion: 'v3',
    });
  },
};

export const docTools: ToolDefinition[] = [
  listDocumentsTool,
  getDocumentTool,
  createDocumentTool,
  listDocumentPagesTool,
  getDocumentPagesTool,
  createDocumentPageTool,
  updateDocumentPageTool,
];
