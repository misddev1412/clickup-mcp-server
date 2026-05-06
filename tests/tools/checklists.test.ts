import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { checklistTools } from '../../src/tools/checklists/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID, FAKE_TASK_ID } from '../helpers/fixtures.js';

const BASE = 'https://api.clickup.com/api/v2';
const CHECKLIST_ID = 'cl_abc123';
const ITEM_ID = 'item_def456';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = checklistTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const checklistFixture = { id: CHECKLIST_ID, task_id: FAKE_TASK_ID, name: 'Test Checklist', items: [] };

describe('create_checklist', () => {
  it('POSTs to /task/{taskId}/checklist', async () => {
    let captured: unknown;
    mswServer.use(http.post(`${BASE}/task/${FAKE_TASK_ID}/checklist`, async ({ request }) => {
      captured = await request.json();
      return HttpResponse.json({ checklist: checklistFixture });
    }));
    await getTool('create_checklist').handler(makeCtx(), { task_id: FAKE_TASK_ID, name: 'My Checklist' });
    expect((captured as { name: string }).name).toBe('My Checklist');
  });
});

describe('edit_checklist', () => {
  it('PUTs to /checklist/{checklistId}', async () => {
    let captured: unknown;
    mswServer.use(http.put(`${BASE}/checklist/${CHECKLIST_ID}`, async ({ request }) => {
      captured = await request.json();
      return HttpResponse.json({ checklist: checklistFixture });
    }));
    await getTool('edit_checklist').handler(makeCtx(), { checklist_id: CHECKLIST_ID, name: 'Renamed' });
    expect((captured as { name: string }).name).toBe('Renamed');
  });
});

describe('delete_checklist', () => {
  it('DELETEs /checklist/{checklistId}', async () => {
    let called = false;
    mswServer.use(http.delete(`${BASE}/checklist/${CHECKLIST_ID}`, () => {
      called = true;
      return new HttpResponse(null, { status: 204 });
    }));
    await getTool('delete_checklist').handler(makeCtx(), { checklist_id: CHECKLIST_ID });
    expect(called).toBe(true);
  });
});

describe('create_checklist_item', () => {
  it('POSTs to /checklist/{checklistId}/checklist_item', async () => {
    let captured: unknown;
    mswServer.use(http.post(`${BASE}/checklist/${CHECKLIST_ID}/checklist_item`, async ({ request }) => {
      captured = await request.json();
      return HttpResponse.json({ checklist: checklistFixture });
    }));
    await getTool('create_checklist_item').handler(makeCtx(), { checklist_id: CHECKLIST_ID, name: 'Item 1' });
    expect((captured as { name: string }).name).toBe('Item 1');
  });
});

describe('edit_checklist_item', () => {
  it('PUTs to /checklist/{checklistId}/checklist_item/{itemId}', async () => {
    let captured: unknown;
    mswServer.use(http.put(`${BASE}/checklist/${CHECKLIST_ID}/checklist_item/${ITEM_ID}`, async ({ request }) => {
      captured = await request.json();
      return HttpResponse.json({ checklist: checklistFixture });
    }));
    await getTool('edit_checklist_item').handler(makeCtx(), { checklist_id: CHECKLIST_ID, checklist_item_id: ITEM_ID, resolved: true });
    expect((captured as { resolved: boolean }).resolved).toBe(true);
  });
});

describe('delete_checklist_item', () => {
  it('DELETEs /checklist/{checklistId}/checklist_item/{itemId}', async () => {
    let called = false;
    mswServer.use(http.delete(`${BASE}/checklist/${CHECKLIST_ID}/checklist_item/${ITEM_ID}`, () => {
      called = true;
      return new HttpResponse(null, { status: 204 });
    }));
    await getTool('delete_checklist_item').handler(makeCtx(), { checklist_id: CHECKLIST_ID, checklist_item_id: ITEM_ID });
    expect(called).toBe(true);
  });
});
