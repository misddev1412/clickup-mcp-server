import { describe, it, expect } from 'vitest';
import { createServer } from '../../src/server.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { z } from 'zod';
import type { ClickUpClient } from '../../src/client/http.js';
import type { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';

function makeCtx(): ToolContext {
  return {
    client: {} as ClickUpClient,
    resolver: {} as IdResolver,
    logger: new Logger('error'),
  };
}

describe('createServer', () => {
  it('creates a server with registered tools', () => {
    const tools = [
      {
        name: 'test_tool',
        description: 'A test tool',
        inputSchema: z.object({ name: z.string() }),
        handler: async (_ctx: ToolContext, input: { name: string }) => ({ echo: input.name }),
      },
    ];
    const server = createServer(tools, makeCtx());
    expect(server).toBeDefined();
  });
});
