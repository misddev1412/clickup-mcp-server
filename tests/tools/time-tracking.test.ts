import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { timeTrackingTools } from '../../src/tools/time-tracking/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID, FAKE_TASK_ID } from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = timeTrackingTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const timeEntryFixture = { id: 'timer_1', task: { id: FAKE_TASK_ID }, start: '1000', end: '2000', duration: '1000', description: '', billable: false };

describe('start_time_tracking', () => {
  it('POSTs to /team/{teamId}/time_entries/start', async () => {
    let captured: unknown;
    mswServer.use(http.post(`${BASE}/team/${FAKE_TEAM_ID}/time_entries/start`, async ({ request }) => {
      captured = await request.json();
      return HttpResponse.json({ data: timeEntryFixture });
    }));
    await getTool('start_time_tracking').handler(makeCtx(), { task_id: FAKE_TASK_ID });
    expect((captured as { tid: string }).tid).toBe(FAKE_TASK_ID);
  });
});

describe('stop_time_tracking', () => {
  it('POSTs to /team/{teamId}/time_entries/stop', async () => {
    let called = false;
    mswServer.use(http.post(`${BASE}/team/${FAKE_TEAM_ID}/time_entries/stop`, () => {
      called = true;
      return HttpResponse.json({ data: timeEntryFixture });
    }));
    await getTool('stop_time_tracking').handler(makeCtx(), {});
    expect(called).toBe(true);
  });
});

describe('get_current_time_entry', () => {
  it('GETs /team/{teamId}/time_entries/current', async () => {
    mswServer.use(http.get(`${BASE}/team/${FAKE_TEAM_ID}/time_entries/current`, () =>
      HttpResponse.json({ data: timeEntryFixture }),
    ));
    const result = await getTool('get_current_time_entry').handler(makeCtx(), {}) as { data: { id: string } };
    expect(result.data.id).toBe('timer_1');
  });
});

describe('add_time_entry', () => {
  it('POSTs time entry with start and duration', async () => {
    let captured: unknown;
    mswServer.use(http.post(`${BASE}/team/${FAKE_TEAM_ID}/time_entries`, async ({ request }) => {
      captured = await request.json();
      return HttpResponse.json({ data: timeEntryFixture });
    }));
    await getTool('add_time_entry').handler(makeCtx(), { start: 1000000, duration: 3600000 });
    expect((captured as { duration: number }).duration).toBe(3600000);
  });
});

describe('delete_time_entry', () => {
  it('DELETEs /team/{teamId}/time_entries/{timerId}', async () => {
    let called = false;
    mswServer.use(http.delete(`${BASE}/team/${FAKE_TEAM_ID}/time_entries/timer_1`, () => {
      called = true;
      return new HttpResponse(null, { status: 204 });
    }));
    await getTool('delete_time_entry').handler(makeCtx(), { timer_id: 'timer_1' });
    expect(called).toBe(true);
  });
});

describe('get_task_time_entries', () => {
  it('GETs /task/{taskId}/time', async () => {
    mswServer.use(http.get(`${BASE}/task/${FAKE_TASK_ID}/time`, () =>
      HttpResponse.json({ data: [timeEntryFixture] }),
    ));
    const result = await getTool('get_task_time_entries').handler(makeCtx(), { task_id: FAKE_TASK_ID }) as { data: unknown[] };
    expect(result.data).toHaveLength(1);
  });
});

describe('get_workspace_time_entries', () => {
  it('GETs /team/{teamId}/time_entries', async () => {
    mswServer.use(http.get(`${BASE}/team/${FAKE_TEAM_ID}/time_entries`, () =>
      HttpResponse.json({ data: [timeEntryFixture] }),
    ));
    const result = await getTool('get_workspace_time_entries').handler(makeCtx(), {}) as { data: unknown[] };
    expect(result.data).toHaveLength(1);
  });
});
