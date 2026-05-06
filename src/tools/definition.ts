import type { z } from 'zod';
import type { ClickUpClient } from '../client/http.js';
import type { IdResolver } from '../utils/id-resolver.js';
import type { Logger } from '../utils/logger.js';

export interface ToolContext {
  client: ClickUpClient;
  resolver: IdResolver;
  logger: Logger;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ToolDefinition<I = any> {
  name: string;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputSchema: z.ZodType<I, any, any>;
  handler: (ctx: ToolContext, input: I) => Promise<unknown>;
}
