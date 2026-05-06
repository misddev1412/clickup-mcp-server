import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { listTools } from '../../src/tools/lists/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import {
  FAKE_API_KEY,
  FAKE_TEAM_ID,
  FAKE_LIST_ID,
  FAKE_FOLDER_ID,
  FAKE_SPACE_ID,
  FAKE_TASK_ID,
} from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = listTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const listFixture = { id: FAKE_LIST_ID, name: 'Test List', task_count: 0, archived: false };

// ── create_list ───────────────────────────────────────────────────────────────

describe('create_list', () => {
  it('POSTs to /space/{spaceId}/list with body', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE}/space/${FAKE_SPACE_ID}/list`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json(listFixture);
      }),
    );
    const result = await getTool('create_list').handler(makeCtx(), {
      space_id: FAKE_SPACE_ID,
      name: 'New List',
    });
    expect((captured as { name: string }).name).toBe('New List');
    expect((result as typeof listFixture).id).toBe(FAKE_LIST_ID);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/space/bad/list`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('create_list').handler(makeCtx(), { space_id: 'bad', name: 'X' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── create_list_in_folder ─────────────────────────────────────────────────────

describe('create_list_in_folder', () => {
  it('POSTs to /folder/{folderId}/list', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE}/folder/${FAKE_FOLDER_ID}/list`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json(listFixture);
      }),
    );
    const result = await getTool('create_list_in_folder').handler(makeCtx(), {
      folder_id: FAKE_FOLDER_ID,
      name: 'Folder List',
    });
    expect((captured as { name: string }).name).toBe('Folder List');
    expect((result as typeof listFixture).id).toBe(FAKE_LIST_ID);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/folder/bad_folder/list`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('create_list_in_folder').handler(makeCtx(), { folder_id: 'bad_folder', name: 'X' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── get_list ──────────────────────────────────────────────────────────────────

describe('get_list', () => {
  it('GETs /list/{listId}', async () => {
    mswServer.use(
      http.get(`${BASE}/list/${FAKE_LIST_ID}`, () => HttpResponse.json(listFixture)),
    );
    const result = await getTool('get_list').handler(makeCtx(), { list_id: FAKE_LIST_ID });
    expect((result as typeof listFixture).name).toBe('Test List');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.get(`${BASE}/list/missing`, () =>
        HttpResponse.json({ err: 'List not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('get_list').handler(makeCtx(), { list_id: 'missing' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── update_list ───────────────────────────────────────────────────────────────

describe('update_list', () => {
  it('PUTs to /list/{listId} with body', async () => {
    let captured: unknown;
    mswServer.use(
      http.put(`${BASE}/list/${FAKE_LIST_ID}`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json({ ...listFixture, name: 'Updated' });
      }),
    );
    await getTool('update_list').handler(makeCtx(), { list_id: FAKE_LIST_ID, name: 'Updated' });
    expect((captured as { name: string }).name).toBe('Updated');
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.put(`${BASE}/list/bad_list`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('update_list').handler(makeCtx(), { list_id: 'bad_list', name: 'X' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── delete_list ───────────────────────────────────────────────────────────────

describe('delete_list', () => {
  it('DELETEs /list/{listId}', async () => {
    let called = false;
    mswServer.use(
      http.delete(`${BASE}/list/${FAKE_LIST_ID}`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('delete_list').handler(makeCtx(), { list_id: FAKE_LIST_ID });
    expect(called).toBe(true);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.delete(`${BASE}/list/bad_list`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('delete_list').handler(makeCtx(), { list_id: 'bad_list' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── move_list ─────────────────────────────────────────────────────────────────

describe('move_list', () => {
  it('POSTs to /folder/{folderId}/list/{listId}', async () => {
    let capturedPath: string | null = null;
    mswServer.use(
      http.post(`${BASE}/folder/${FAKE_FOLDER_ID}/list/${FAKE_LIST_ID}`, ({ request }) => {
        capturedPath = new URL(request.url).pathname;
        return HttpResponse.json(listFixture);
      }),
    );
    await getTool('move_list').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
      folder_id: FAKE_FOLDER_ID,
    });
    expect(capturedPath).toContain(FAKE_FOLDER_ID);
    expect(capturedPath).toContain(FAKE_LIST_ID);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/folder/bad/list/${FAKE_LIST_ID}`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('move_list').handler(makeCtx(), { list_id: FAKE_LIST_ID, folder_id: 'bad' }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── get_list_custom_fields ────────────────────────────────────────────────────

describe('get_list_custom_fields', () => {
  it('GETs /list/{listId}/field', async () => {
    mswServer.use(
      http.get(`${BASE}/list/${FAKE_LIST_ID}/field`, () =>
        HttpResponse.json({ fields: [{ id: 'f1', name: 'Priority' }] }),
      ),
    );
    const result = await getTool('get_list_custom_fields').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
    }) as { fields: Array<{ id: string }> };
    expect(result.fields).toHaveLength(1);
    expect(result.fields[0].id).toBe('f1');
  });

  it('returns empty fields array when none exist', async () => {
    mswServer.use(
      http.get(`${BASE}/list/${FAKE_LIST_ID}/field`, () =>
        HttpResponse.json({ fields: [] }),
      ),
    );
    const result = await getTool('get_list_custom_fields').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
    }) as { fields: unknown[] };
    expect(result.fields).toEqual([]);
  });
});

// ── add_task_to_list ──────────────────────────────────────────────────────────

describe('add_task_to_list', () => {
  it('POSTs to /list/{listId}/task/{taskId}', async () => {
    let called = false;
    mswServer.use(
      http.post(`${BASE}/list/${FAKE_LIST_ID}/task/${FAKE_TASK_ID}`, () => {
        called = true;
        return HttpResponse.json({});
      }),
    );
    await getTool('add_task_to_list').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
      task_id: FAKE_TASK_ID,
    });
    expect(called).toBe(true);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/list/bad_list/task/${FAKE_TASK_ID}`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('add_task_to_list').handler(makeCtx(), {
        list_id: 'bad_list',
        task_id: FAKE_TASK_ID,
      }),
    ).rejects.toThrow('Resource not found');
  });
});

// ── remove_task_from_list ─────────────────────────────────────────────────────

describe('remove_task_from_list', () => {
  it('DELETEs /list/{listId}/task/{taskId}', async () => {
    let called = false;
    mswServer.use(
      http.delete(`${BASE}/list/${FAKE_LIST_ID}/task/${FAKE_TASK_ID}`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('remove_task_from_list').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
      task_id: FAKE_TASK_ID,
    });
    expect(called).toBe(true);
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.delete(`${BASE}/list/bad_list/task/${FAKE_TASK_ID}`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(
      getTool('remove_task_from_list').handler(makeCtx(), {
        list_id: 'bad_list',
        task_id: FAKE_TASK_ID,
      }),
    ).rejects.toThrow('Resource not found');
  });
});
