import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { bulkTaskTools } from '../../src/tools/tasks/bulk/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID, FAKE_LIST_ID, taskFixture } from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';
const BASE_V3 = 'https://api.clickup.com/api/v3';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const tool = bulkTaskTools.find((t) => t.name === name);
  if (!tool) throw new Error(`Tool ${name} not found`);
  return tool;
}

describe('create_bulk_tasks', () => {
  it('creates multiple tasks in parallel and returns created array', async () => {
    mswServer.use(
      http.post(`${BASE}/list/${FAKE_LIST_ID}/task`, async ({ request }) => {
        const body = await request.json() as { name: string };
        return HttpResponse.json({ ...taskFixture, name: body.name });
      }),
    );
    const result = await getTool('create_bulk_tasks').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
      tasks: [{ name: 'Task A' }, { name: 'Task B' }],
    }) as { created: unknown[]; failed: unknown[] };
    expect(result.created).toHaveLength(2);
    expect(result.failed).toHaveLength(0);
  });

  it('reports partial failures without throwing', async () => {
    let callCount = 0;
    mswServer.use(
      http.post(`${BASE}/list/${FAKE_LIST_ID}/task`, async ({ request }) => {
        callCount++;
        const body = await request.json() as { name: string };
        if (body.name === 'Bad Task') {
          return HttpResponse.json({ err: 'Invalid', ECODE: 'TASK_001' }, { status: 422 });
        }
        return HttpResponse.json({ ...taskFixture, name: body.name });
      }),
    );
    const result = await getTool('create_bulk_tasks').handler(makeCtx(), {
      list_id: FAKE_LIST_ID,
      tasks: [{ name: 'Good Task' }, { name: 'Bad Task' }],
    }) as { created: unknown[]; failed: unknown[] };
    expect(callCount).toBe(2);
    expect(result.created).toHaveLength(1);
    expect(result.failed).toHaveLength(1);
    expect((result.failed[0] as { name: string }).name).toBe('Bad Task');
  });
});

describe('update_bulk_tasks', () => {
  it('updates multiple tasks in parallel', async () => {
    const taskIds = ['t1', 't2'];
    mswServer.use(
      http.put(`${BASE}/task/t1`, () => HttpResponse.json({ ...taskFixture, id: 't1' })),
      http.put(`${BASE}/task/t2`, () => HttpResponse.json({ ...taskFixture, id: 't2' })),
    );
    const result = await getTool('update_bulk_tasks').handler(makeCtx(), {
      updates: taskIds.map((task_id) => ({ task_id, status: 'done' })),
    }) as { updated: unknown[]; failed: unknown[] };
    expect(result.updated).toHaveLength(2);
    expect(result.failed).toHaveLength(0);
  });

  it('reports failed updates', async () => {
    mswServer.use(
      http.put(`${BASE}/task/t_good`, () => HttpResponse.json(taskFixture)),
      http.put(`${BASE}/task/t_bad`, () => HttpResponse.json({ err: 'Not found' }, { status: 404 })),
    );
    const result = await getTool('update_bulk_tasks').handler(makeCtx(), {
      updates: [{ task_id: 't_good', status: 'done' }, { task_id: 't_bad', status: 'done' }],
    }) as { updated: unknown[]; failed: unknown[] };
    expect(result.updated).toHaveLength(1);
    expect(result.failed).toHaveLength(1);
  });
});

describe('delete_bulk_tasks', () => {
  it('deletes multiple tasks in parallel', async () => {
    mswServer.use(
      http.delete(`${BASE}/task/t1`, () => new HttpResponse(null, { status: 204 })),
      http.delete(`${BASE}/task/t2`, () => new HttpResponse(null, { status: 204 })),
    );
    const result = await getTool('delete_bulk_tasks').handler(makeCtx(), {
      task_ids: ['t1', 't2'],
    }) as { deleted: string[]; failed: unknown[] };
    expect(result.deleted).toEqual(['t1', 't2']);
    expect(result.failed).toHaveLength(0);
  });

  it('reports partial delete failures', async () => {
    mswServer.use(
      http.delete(`${BASE}/task/t_ok`, () => new HttpResponse(null, { status: 204 })),
      http.delete(`${BASE}/task/t_err`, () => HttpResponse.json({ err: 'Not found' }, { status: 404 })),
    );
    const result = await getTool('delete_bulk_tasks').handler(makeCtx(), {
      task_ids: ['t_ok', 't_err'],
    }) as { deleted: string[]; failed: unknown[] };
    expect(result.deleted).toEqual(['t_ok']);
    expect(result.failed).toHaveLength(1);
  });
});

describe('move_bulk_tasks', () => {
  it('moves multiple tasks to destination list', async () => {
    const destList = 'list_dest';
    mswServer.use(
      http.put(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/tasks/t1/home_list/${destList}`,
        () => HttpResponse.json({ id: 't1' }),
      ),
      http.put(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/tasks/t2/home_list/${destList}`,
        () => HttpResponse.json({ id: 't2' }),
      ),
    );
    const result = await getTool('move_bulk_tasks').handler(makeCtx(), {
      task_ids: ['t1', 't2'],
      list_id: destList,
    }) as { moved: unknown[]; failed: unknown[] };
    expect(result.moved).toHaveLength(2);
    expect(result.failed).toHaveLength(0);
  });
});
