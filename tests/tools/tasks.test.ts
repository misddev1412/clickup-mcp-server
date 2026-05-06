import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { taskTools } from '../../src/tools/tasks/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID, FAKE_TASK_ID, FAKE_LIST_ID, taskFixture } from '../helpers/fixtures.js';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return {
    client,
    resolver: new IdResolver(client),
    logger: new Logger('error'),
  };
}

function getTool(name: string) {
  const tool = taskTools.find((t) => t.name === name);
  if (!tool) throw new Error(`Tool ${name} not found`);
  return tool;
}

const BASE = 'https://api.clickup.com/api/v2';
const BASE_V3 = 'https://api.clickup.com/api/v3';

describe('create_task', () => {
  it('POSTs to /list/{listId}/task with name and optional fields', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE}/list/${FAKE_LIST_ID}/task`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json(taskFixture);
      }),
    );
    const tool = getTool('create_task');
    const result = await tool.handler(makeCtx(), { list_id: FAKE_LIST_ID, name: 'New Task', priority: 2 });
    expect(captured).toMatchObject({ name: 'New Task', priority: 2 });
    expect((result as typeof taskFixture).id).toBe(FAKE_TASK_ID);
  });

  it('throws ClickUpError on 404', async () => {
    mswServer.use(
      http.post(`${BASE}/list/bad_list/task`, () =>
        HttpResponse.json({ err: 'List not found', ECODE: 'LIST_004' }, { status: 404 }),
      ),
    );
    const tool = getTool('create_task');
    await expect(tool.handler(makeCtx(), { list_id: 'bad_list', name: 'Task' })).rejects.toThrow('Resource not found');
  });
});

describe('get_task', () => {
  it('GETs /task/{taskId}', async () => {
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}`, () => HttpResponse.json(taskFixture)),
    );
    const tool = getTool('get_task');
    const result = await tool.handler(makeCtx(), { task_id: FAKE_TASK_ID });
    expect((result as typeof taskFixture).id).toBe(FAKE_TASK_ID);
  });

  it('passes query params', async () => {
    let capturedUrl: string | null = null;
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}`, ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json(taskFixture);
      }),
    );
    const tool = getTool('get_task');
    await tool.handler(makeCtx(), { task_id: FAKE_TASK_ID, include_subtasks: true });
    expect(capturedUrl).toContain('include_subtasks=true');
  });
});

describe('update_task', () => {
  it('PUTs to /task/{taskId} with body', async () => {
    let captured: unknown;
    mswServer.use(
      http.put(`${BASE}/task/${FAKE_TASK_ID}`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json({ ...taskFixture, name: 'Updated' });
      }),
    );
    const tool = getTool('update_task');
    await tool.handler(makeCtx(), { task_id: FAKE_TASK_ID, name: 'Updated', status: 'in progress' });
    expect(captured).toMatchObject({ name: 'Updated', status: 'in progress' });
  });

  it('throws on 404', async () => {
    mswServer.use(
      http.put(`${BASE}/task/bad_id`, () =>
        HttpResponse.json({ err: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(getTool('update_task').handler(makeCtx(), { task_id: 'bad_id', name: 'X' }))
      .rejects.toThrow('Resource not found');
  });
});

describe('delete_task', () => {
  it('DELETEs /task/{taskId}', async () => {
    let called = false;
    mswServer.use(
      http.delete(`${BASE}/task/${FAKE_TASK_ID}`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('delete_task').handler(makeCtx(), { task_id: FAKE_TASK_ID });
    expect(called).toBe(true);
  });
});

describe('duplicate_task', () => {
  it('GETs source task then POSTs copy to same list', async () => {
    let createdBody: unknown;
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}`, () => HttpResponse.json(taskFixture)),
      http.post(`${BASE}/list/${FAKE_LIST_ID}/task`, async ({ request }) => {
        createdBody = await request.json();
        return HttpResponse.json({ ...taskFixture, id: 'task_copy', name: 'Test Task (copy)' });
      }),
    );
    await getTool('duplicate_task').handler(makeCtx(), { task_id: FAKE_TASK_ID });
    expect((createdBody as { name: string }).name).toBe('Test Task (copy)');
  });

  it('POSTs copy to specified destination list', async () => {
    const destList = 'list_dest';
    let capturedPath: string | null = null;
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}`, () => HttpResponse.json(taskFixture)),
      http.post(`${BASE}/list/${destList}/task`, ({ request }) => {
        capturedPath = new URL(request.url).pathname;
        return HttpResponse.json({ ...taskFixture, id: 'task_copy2' });
      }),
    );
    await getTool('duplicate_task').handler(makeCtx(), { task_id: FAKE_TASK_ID, list_id: destList });
    expect(capturedPath).toContain(destList);
  });
});

describe('move_task', () => {
  it('PUTs to v3 workspaces endpoint', async () => {
    let capturedUrl: string | null = null;
    mswServer.use(
      http.put(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/tasks/${FAKE_TASK_ID}/home_list/${FAKE_LIST_ID}`,
        ({ request }) => {
          capturedUrl = request.url;
          return HttpResponse.json({ id: FAKE_TASK_ID });
        },
      ),
    );
    await getTool('move_task').handler(makeCtx(), { task_id: FAKE_TASK_ID, list_id: FAKE_LIST_ID });
    expect(capturedUrl).toContain('/api/v3/');
  });
});

describe('get_task_comments', () => {
  it('GETs /task/{taskId}/comment', async () => {
    const comments = [{ id: 'c1', comment_text: 'Hello', user: {}, date: '1234', resolved: false, assignee: null }];
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}/comment`, () => HttpResponse.json({ comments })),
    );
    const result = await getTool('get_task_comments').handler(makeCtx(), { task_id: FAKE_TASK_ID }) as { comments: unknown[] };
    expect(result.comments).toHaveLength(1);
  });
});

describe('create_task_comment', () => {
  it('POSTs comment to /task/{taskId}/comment', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE}/task/${FAKE_TASK_ID}/comment`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json({ id: 'c2', comment_text: 'Hello', hist_id: 'h1', date: '1234' });
      }),
    );
    await getTool('create_task_comment').handler(makeCtx(), {
      task_id: FAKE_TASK_ID,
      comment_text: 'Hello',
      notify_all: false,
    });
    expect((captured as { comment_text: string }).comment_text).toBe('Hello');
  });
});

describe('add_tag_to_task', () => {
  it('POSTs to /task/{taskId}/tag/{tagName}', async () => {
    let called = false;
    mswServer.use(
      http.post(`${BASE}/task/${FAKE_TASK_ID}/tag/urgent`, () => {
        called = true;
        return HttpResponse.json({});
      }),
    );
    await getTool('add_tag_to_task').handler(makeCtx(), { task_id: FAKE_TASK_ID, tag_name: 'urgent' });
    expect(called).toBe(true);
  });
});

describe('remove_tag_from_task', () => {
  it('DELETEs /task/{taskId}/tag/{tagName}', async () => {
    let called = false;
    mswServer.use(
      http.delete(`${BASE}/task/${FAKE_TASK_ID}/tag/urgent`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('remove_tag_from_task').handler(makeCtx(), { task_id: FAKE_TASK_ID, tag_name: 'urgent' });
    expect(called).toBe(true);
  });
});

describe('add_task_link', () => {
  it('POSTs to /task/{taskId}/link/{linksTo}', async () => {
    const linkedTask = 'task_linked';
    let called = false;
    mswServer.use(
      http.post(`${BASE}/task/${FAKE_TASK_ID}/link/${linkedTask}`, () => {
        called = true;
        return HttpResponse.json({ task: taskFixture, task_from: taskFixture });
      }),
    );
    await getTool('add_task_link').handler(makeCtx(), { task_id: FAKE_TASK_ID, links_to: linkedTask });
    expect(called).toBe(true);
  });
});

describe('delete_task_link', () => {
  it('DELETEs /task/{taskId}/link/{linksTo}', async () => {
    const linkedTask = 'task_linked';
    let called = false;
    mswServer.use(
      http.delete(`${BASE}/task/${FAKE_TASK_ID}/link/${linkedTask}`, () => {
        called = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await getTool('delete_task_link').handler(makeCtx(), { task_id: FAKE_TASK_ID, links_to: linkedTask });
    expect(called).toBe(true);
  });
});

describe('get_task_links', () => {
  it('returns linked_tasks from task response', async () => {
    const taskWithLinks = { ...taskFixture, linked_tasks: [{ task_id: 'task_other', link_id: 'link1', date_created: '1234', userid: '1' }] };
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}`, () => HttpResponse.json(taskWithLinks)),
    );
    const result = await getTool('get_task_links').handler(makeCtx(), { task_id: FAKE_TASK_ID }) as { linked_tasks: unknown[] };
    expect(result.linked_tasks).toHaveLength(1);
  });

  it('returns empty array when no links', async () => {
    mswServer.use(
      http.get(`${BASE}/task/${FAKE_TASK_ID}`, () => HttpResponse.json(taskFixture)),
    );
    const result = await getTool('get_task_links').handler(makeCtx(), { task_id: FAKE_TASK_ID }) as { linked_tasks: unknown[] };
    expect(result.linked_tasks).toHaveLength(0);
  });
});

describe('set_task_custom_field', () => {
  it('POSTs value to /task/{taskId}/field/{fieldId}', async () => {
    let captured: unknown;
    const fieldId = 'field_uuid';
    mswServer.use(
      http.post(`${BASE}/task/${FAKE_TASK_ID}/field/${fieldId}`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json({});
      }),
    );
    await getTool('set_task_custom_field').handler(makeCtx(), {
      task_id: FAKE_TASK_ID,
      field_id: fieldId,
      value: 'custom_value',
    });
    expect((captured as { value: string }).value).toBe('custom_value');
  });
});
