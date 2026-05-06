import { z } from 'zod';
import { ClickUpClient } from './client/http.js';
import { TokenBucket } from './client/rate-limit.js';
import { withRetry } from './client/retry.js';
import { IdResolver } from './utils/id-resolver.js';
import { Logger } from './utils/logger.js';
import { startServer } from './server.js';
import { getAllTools } from './tools/index.js';

const envSchema = z.object({
  CLICKUP_API_KEY: z.string().min(1, 'CLICKUP_API_KEY is required'),
  CLICKUP_TEAM_ID: z.string().min(1, 'CLICKUP_TEAM_ID is required'),
  CLICKUP_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  CLICKUP_DISABLED_TOOLS: z.string().optional(),
  CLICKUP_RATE_LIMIT_RPM: z.coerce.number().int().positive().default(100),
});

async function main(): Promise<void> {
  const env = envSchema.safeParse(process.env);
  if (!env.success) {
    const issues = env.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    process.stderr.write(`Configuration error:\n${issues}\n`);
    process.exit(1);
  }

  const { CLICKUP_API_KEY, CLICKUP_TEAM_ID, CLICKUP_LOG_LEVEL, CLICKUP_DISABLED_TOOLS, CLICKUP_RATE_LIMIT_RPM } = env.data;

  const logger = new Logger(CLICKUP_LOG_LEVEL);
  const bucket = new TokenBucket(CLICKUP_RATE_LIMIT_RPM);
  const fetchWithRetry = withRetry(globalThis.fetch, { bucket });

  const client = new ClickUpClient({
    apiKey: CLICKUP_API_KEY,
    teamId: CLICKUP_TEAM_ID,
    fetchImpl: fetchWithRetry,
  });

  // Smoke test
  try {
    await client.request({ method: 'GET', path: `/team/{teamId}`, pathParams: { teamId: CLICKUP_TEAM_ID } });
    logger.info('Connected to ClickUp', { teamId: CLICKUP_TEAM_ID });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Cannot connect to ClickUp: ${msg}\n`);
    process.exit(1);
  }

  const resolver = new IdResolver(client);
  const ctx = { client, resolver, logger };

  const disabledDomains = CLICKUP_DISABLED_TOOLS
    ? CLICKUP_DISABLED_TOOLS.split(',').map((s) => s.trim())
    : [];

  const tools = getAllTools(disabledDomains);
  logger.info('Starting ClickUp MCP server', { tools: tools.length });

  await startServer(tools, ctx);
}

main().catch((err) => {
  process.stderr.write(`Fatal: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
