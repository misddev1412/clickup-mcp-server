import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { folderTools } from '../../src/tools/folders/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import {
  FAKE_API_KEY,
  FAKE_TEAM_ID,
  FAKE_FOLDER_ID,
  FAKE_SPACE_ID,
} from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = folderTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const folderFixture = {
  id: FAKE_FOLDER_ID,
  name: 'Test Folder',
  orderindex: 0,
  override_statuses: false,
  hidden: false,
  space: { id: FAKE_SPACE_ID, name: 'Test Space' },
  task_count: '0',
  lists: [],
};

// ── create_folder ─────────────────────────────────────────────────────────────

describe('create_folder', () => {
  it('POSTs to /space/{spaceId}/folder with body', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE}/space/${FAKE_SPACE_ID}/folder`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json(folderFixture);
      }),
    );
    const result = await getTool('create_folder').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
      name: 'Test Folder',
    });
    expect((captured as { name: string }).name).toBe('Test Folder');
    expect((result as typeof folderFixture).id).toBe(FAKE_FOLDER_ID);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/space/bad/folder`, () =>
        HttpResponse.json({ err: 'Space not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('create_folder').handler(makeCtx(), { space_id: 'bad', name: 'X' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── get_folder ────────────────────────────────────────────────────────────────

describe('get_folder', () => {
  it('GETs /folder/{folderId}', async () => {
    mswServer.use(
      http.get(`${BASE}/folder/${FAKE_FOLDER_ID}`, () => HttpResponse.json(folderFixture)),
    );
    const result = await getTool('get_folder').handler(makeCtx(), { folder_id: FAKE_FOLDER_ID });
    expect((result as typeof folderFixture).name).toBe('Test Folder');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.get(`${BASE}/folder/bad`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('get_folder').handler(makeCtx(), { folder_id: 'bad' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── update_folder ─────────────────────────────────────────────────────────────

describe('update_folder', () => {
  it('PUTs to /folder/{folderId} with body', async () => {
    let captured: unknown;
    mswServer.use(
      http.put(`${BASE}/folder/${FAKE_FOLDER_ID}`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json({ ...folderFixture, name: 'Renamed Folder' });
      }),
    );
    await getTool('update_folder').handler(makeCtx(), {
      folder_id: FAKE_FOLDER_ID,
      name: 'Renamed Folder',
    });
    expect((captured as { name: string }).name).toBe('Renamed Folder');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.put(`${BASE}/folder/bad`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('update_folder').handler(makeCtx(), { folder_id: 'bad', name: 'X' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── delete_folder ─────────────────────────────────────────────────────────────

describe('delete_folder', () => {
  it('DELETEs /folder/{folderId}', async () => {
    let called = false;
    mswServer.use(
      http.delete(`${BASE}/folder/${FAKE_FOLDER_ID}`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('delete_folder').handler(makeCtx(), { folder_id: FAKE_FOLDER_ID });
    expect(called).toBe(true);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.delete(`${BASE}/folder/bad`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('delete_folder').handler(makeCtx(), { folder_id: 'bad' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── move_folder ───────────────────────────────────────────────────────────────

describe('move_folder', () => {
  it('POSTs to /space/{spaceId}/folder/{folderId}', async () => {
    let capturedPath: string | null = null;
    mswServer.use(
      http.post(`${BASE}/space/${FAKE_SPACE_ID}/folder/${FAKE_FOLDER_ID}`, ({ request }) => {
        capturedPath = new URL(request.url).pathname;
        return HttpResponse.json(folderFixture);
      }),
    );
    await getTool('move_folder').handler(makeCtx(), {
      folder_id: FAKE_FOLDER_ID,
      space_id: FAKE_SPACE_ID,
    });
    expect(capturedPath).toContain(FAKE_SPACE_ID);
    expect(capturedPath).toContain(FAKE_FOLDER_ID);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/space/bad_space/folder/${FAKE_FOLDER_ID}`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('move_folder').handler(makeCtx(), {
        folder_id: FAKE_FOLDER_ID,
        space_id: 'bad_space',
      }),
    ).rejects.toThrow('Resource not found');
  });
});
