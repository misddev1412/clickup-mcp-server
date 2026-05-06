import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { tagTools } from '../../src/tools/tags/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID, FAKE_SPACE_ID } from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = tagTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const tagFixture = { name: 'urgent', tag_fg: '#ffffff', tag_bg: '#ff0000' };

// ── get_space_tags ────────────────────────────────────────────────────────────

describe('get_space_tags', () => {
  it('GETs /space/{spaceId}/tag', async () => {
    mswServer.use(
      http.get(`${BASE}/space/${FAKE_SPACE_ID}/tag`, () =>
        HttpResponse.json({ tags: [tagFixture] }),
      ),
    );
    const result = await getTool('get_space_tags').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
    }) as { tags: unknown[] };
    expect(result.tags).toHaveLength(1);
  });

  it('returns empty tags array when space has no tags', async () => {
    mswServer.use(
      http.get(`${BASE}/space/${FAKE_SPACE_ID}/tag`, () => HttpResponse.json({ tags: [] })),
    );
    const result = await getTool('get_space_tags').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
    }) as { tags: unknown[] };
    expect(result.tags).toEqual([]);
  });
});

// ── create_space_tag ──────────────────────────────────────────────────────────

describe('create_space_tag', () => {
  it('POSTs to /space/{spaceId}/tag with tag body', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE}/space/${FAKE_SPACE_ID}/tag`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json({});
      }),
    );
    await getTool('create_space_tag').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
      name: 'urgent',
      tag_fg: '#ffffff',
      tag_bg: '#ff0000',
    });
    expect((captured as { tag: { name: string } }).tag.name).toBe('urgent');
    expect((captured as { tag: { tag_fg: string } }).tag.tag_fg).toBe('#ffffff');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/space/bad/tag`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('create_space_tag').handler(makeCtx(), { space_id: 'bad', name: 'x' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── update_space_tag ──────────────────────────────────────────────────────────

describe('update_space_tag', () => {
  it('PUTs to /space/{spaceId}/tag/{tagName} with tag body', async () => {
    let captured: unknown;
    let capturedPath: string | null = null;
    mswServer.use(
      http.put(`${BASE}/space/${FAKE_SPACE_ID}/tag/urgent`, async ({ request }) => {
        captured = await request.json();
        capturedPath = new URL(request.url).pathname;
        return HttpResponse.json({});
      }),
    );
    await getTool('update_space_tag').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
      tag_name: 'urgent',
      name: 'critical',
      tag_bg: '#cc0000',
    });
    expect(capturedPath).toContain('urgent');
    expect((captured as { tag: { name: string } }).tag.name).toBe('critical');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.put(`${BASE}/space/bad/tag/urgent`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('update_space_tag').handler(makeCtx(), {
        space_id: 'bad',
        tag_name: 'urgent',
        name: 'critical',
      }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── delete_space_tag ──────────────────────────────────────────────────────────

describe('delete_space_tag', () => {
  it('DELETEs /space/{spaceId}/tag/{tagName}', async () => {
    let capturedPath: string | null = null;
    mswServer.use(
      http.delete(`${BASE}/space/${FAKE_SPACE_ID}/tag/urgent`, ({ request }) => {
        capturedPath = new URL(request.url).pathname;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('delete_space_tag').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
      tag_name: 'urgent',
    });
    expect(capturedPath).toContain('urgent');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.delete(`${BASE}/space/bad/tag/urgent`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('delete_space_tag').handler(makeCtx(), {
        space_id: 'bad',
        tag_name: 'urgent',
      }),
    ).rejects.toThrow('Resource not found');
  });
});
