import type { z } from 'zod';
import type { ClickUpClient } from '../client/http.js';
import type { IdResolver } from '../utils/id-resolver.js';
import type { Logger } from '../utils/logger.js';

export interface ToolContext {
  client: ClickUpClient;
  resolver: IdResolver;
  logger: Logger;
}

export interface ToolDefinition<I = unknown> {
  name: string;
  description: string;
  inputSchema: z.ZodType<I>;
  handler: (ctx: ToolContext, input: I) => Promise<unknown>;
}
