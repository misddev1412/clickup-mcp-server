import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { chatTools } from '../../src/tools/chat/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID } from '../helpers/fixtures.js';

const BASE_V3 = 'https://api.clickup.com/api/v3';
const CHANNEL_ID = 'ch_abc123';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = chatTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const channelFixture = { id: CHANNEL_ID, name: 'general', workspace_id: FAKE_TEAM_ID };
const messageFixture = { id: 'msg_1', content: 'Hello', created_at: '1234567890' };

describe('get_chat_channels', () => {
  it('GETs v3 /workspaces/{id}/channels', async () => {
    mswServer.use(
      http.get(`${BASE_V3}/workspaces/${FAKE_TEAM_ID}/channels`, () =>
        HttpResponse.json({ channels: [channelFixture] }),
      ),
    );
    const result = (await getTool('get_chat_channels').handler(makeCtx(), {})) as {
      channels: unknown[];
    };
    expect(result.channels).toHaveLength(1);
  });
});

describe('create_chat_channel', () => {
  it('POSTs to v3 /workspaces/{id}/channels', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE_V3}/workspaces/${FAKE_TEAM_ID}/channels`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json(channelFixture);
      }),
    );
    await getTool('create_chat_channel').handler(makeCtx(), { name: 'general' });
    expect((captured as { name: string }).name).toBe('general');
  });
});

describe('get_chat_messages', () => {
  it('GETs v3 /workspaces/{id}/channels/{channelId}/messages', async () => {
    mswServer.use(
      http.get(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/channels/${CHANNEL_ID}/messages`,
        () => HttpResponse.json({ messages: [messageFixture] }),
      ),
    );
    const result = (await getTool('get_chat_messages').handler(makeCtx(), {
      channel_id: CHANNEL_ID,
    })) as { messages: unknown[] };
    expect(result.messages).toHaveLength(1);
  });
});

describe('create_chat_message', () => {
  it('POSTs to v3 /workspaces/{id}/channels/{channelId}/messages', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/channels/${CHANNEL_ID}/messages`,
        async ({ request }) => {
          captured = await request.json();
          return HttpResponse.json(messageFixture);
        },
      ),
    );
    await getTool('create_chat_message').handler(makeCtx(), {
      channel_id: CHANNEL_ID,
      content: 'Hello!',
    });
    expect((captured as { content: string }).content).toBe('Hello!');
  });
});
