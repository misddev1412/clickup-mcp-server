import { describe, it, expect, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { ClickUpError } from '../../src/client/errors.js';

const API_KEY = 'pk_test_fake';
const TEAM_ID = '9999999';

function makeClient() {
  return new ClickUpClient({ apiKey: API_KEY, teamId: TEAM_ID });
}

describe('ClickUpClient', () => {
  it('sends Authorization header without Bearer prefix', async () => {
    let capturedAuth: string | null = null;

    mswServer.use(
      http.get('https://api.clickup.com/api/v2/task/abc', ({ request }) => {
        capturedAuth = request.headers.get('Authorization');
        return HttpResponse.json({ id: 'abc', name: 'Test' });
      }),
    );

    const client = makeClient();
    await client.request({ method: 'GET', path: '/task/{taskId}', pathParams: { taskId: 'abc' } });

    expect(capturedAuth).toBe(API_KEY);
    expect(capturedAuth).not.toContain('Bearer');
  });

  it('interpolates path params', async () => {
    let capturedUrl: string | null = null;

    mswServer.use(
      http.get('https://api.clickup.com/api/v2/list/list123/task', ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({ tasks: [] });
      }),
    );

    const client = makeClient();
    await client.request({
      method: 'GET',
      path: '/list/{listId}/task',
      pathParams: { listId: 'list123' },
    });

    expect(capturedUrl).toContain('/list/list123/task');
  });

  it('appends query params, skipping null/undefined', async () => {
    let capturedUrl: string | null = null;

    mswServer.use(
      http.get('https://api.clickup.com/api/v2/list/l1/task', ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({ tasks: [] });
      }),
    );

    const client = makeClient();
    await client.request({
      method: 'GET',
      path: '/list/{listId}/task',
      pathParams: { listId: 'l1' },
      query: { page: 0, archived: undefined, subtasks: true },
    });

    const url = new URL(capturedUrl!);
    expect(url.searchParams.get('page')).toBe('0');
    expect(url.searchParams.get('subtasks')).toBe('true');
    expect(url.searchParams.has('archived')).toBe(false);
  });

  it('sends JSON body on POST', async () => {
    let capturedBody: unknown = null;

    mswServer.use(
      http.post('https://api.clickup.com/api/v2/list/l1/task', async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json({ id: 'task1', name: 'New Task' });
      }),
    );

    const client = makeClient();
    await client.request({
      method: 'POST',
      path: '/list/{listId}/task',
      pathParams: { listId: 'l1' },
      body: { name: 'New Task', priority: 2 },
    });

    expect(capturedBody).toEqual({ name: 'New Task', priority: 2 });
  });

  it('uses v3 base URL when apiVersion is v3', async () => {
    let capturedUrl: string | null = null;

    mswServer.use(
      http.get('https://api.clickup.com/api/v3/workspaces/9999999/docs', ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({ docs: [] });
      }),
    );

    const client = makeClient();
    await client.request({
      method: 'GET',
      path: '/workspaces/{teamId}/docs',
      pathParams: { teamId: TEAM_ID },
      apiVersion: 'v3',
    });

    expect(capturedUrl).toContain('api/v3');
  });

  it('throws ClickUpError on 401', async () => {
    mswServer.use(
      http.get('https://api.clickup.com/api/v2/task/bad', () =>
        HttpResponse.json({ err: 'Token invalid', ECODE: 'OAUTH_017' }, { status: 401 }),
      ),
    );

    const client = makeClient();
    await expect(
      client.request({ method: 'GET', path: '/task/{taskId}', pathParams: { taskId: 'bad' } }),
    ).rejects.toThrow(ClickUpError);
  });

  it('throws ClickUpError with status 404', async () => {
    mswServer.use(
      http.get('https://api.clickup.com/api/v2/task/notfound', () =>
        HttpResponse.json({ err: 'Not Found', ECODE: 'ITEM_004' }, { status: 404 }),
      ),
    );

    const client = makeClient();
    const err = await client
      .request({ method: 'GET', path: '/task/{taskId}', pathParams: { taskId: 'notfound' } })
      .catch((e) => e as ClickUpError);

    expect(err).toBeInstanceOf(ClickUpError);
    expect(err.status).toBe(404);
  });

  it('returns empty object on 204', async () => {
    mswServer.use(
      http.delete('https://api.clickup.com/api/v2/task/t1', () =>
        new HttpResponse(null, { status: 204 }),
      ),
    );

    const client = makeClient();
    const result = await client.request({ method: 'DELETE', path: '/task/{taskId}', pathParams: { taskId: 't1' } });
    expect(result).toEqual({});
  });

  it('appends array query params as repeated keys', async () => {
    let capturedUrl: string | null = null;

    mswServer.use(
      http.get('https://api.clickup.com/api/v2/list/l1/task', ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({ tasks: [] });
      }),
    );

    const client = makeClient();
    await client.request({
      method: 'GET',
      path: '/list/{listId}/task',
      pathParams: { listId: 'l1' },
      query: { statuses: ['open', 'in progress'] },
    });

    const url = new URL(capturedUrl!);
    expect(url.searchParams.getAll('statuses')).toEqual(['open', 'in progress']);
  });
});
