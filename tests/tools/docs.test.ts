import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { mswServer } from '../helpers/msw-setup.js';
import { ClickUpClient } from '../../src/client/http.js';
import { IdResolver } from '../../src/utils/id-resolver.js';
import { Logger } from '../../src/utils/logger.js';
import { docTools } from '../../src/tools/docs/index.js';
import type { ToolContext } from '../../src/tools/definition.js';
import { FAKE_API_KEY, FAKE_TEAM_ID } from '../helpers/fixtures.js';

const BASE_V3 = 'https://api.clickup.com/api/v3';
const DOC_ID = 'doc_abc123';
const PAGE_ID = 'page_def456';

function makeCtx(): ToolContext {
  const client = new ClickUpClient({ apiKey: FAKE_API_KEY, teamId: FAKE_TEAM_ID });
  return { client, resolver: new IdResolver(client), logger: new Logger('error') };
}

function getTool(name: string) {
  const t = docTools.find((t) => t.name === name);
  if (!t) throw new Error(`Tool ${name} not found`);
  return t;
}

const docFixture = { id: DOC_ID, name: 'Test Doc', workspace_id: FAKE_TEAM_ID };
const pageFixture = { id: PAGE_ID, name: 'Test Page', content: '# Hello' };

describe('list_documents', () => {
  it('GETs v3 /workspaces/{id}/docs', async () => {
    mswServer.use(
      http.get(`${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs`, () =>
        HttpResponse.json({ docs: [docFixture] }),
      ),
    );
    const result = (await getTool('list_documents').handler(makeCtx(), {})) as {
      docs: unknown[];
    };
    expect(result.docs).toHaveLength(1);
  });
});

describe('get_document', () => {
  it('GETs v3 /workspaces/{id}/docs/{docId}', async () => {
    mswServer.use(
      http.get(`${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs/${DOC_ID}`, () =>
        HttpResponse.json(docFixture),
      ),
    );
    const result = (await getTool('get_document').handler(makeCtx(), {
      doc_id: DOC_ID,
    })) as typeof docFixture;
    expect(result.id).toBe(DOC_ID);
  });
});

describe('create_document', () => {
  it('POSTs to v3 /workspaces/{id}/docs', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(`${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs`, async ({ request }) => {
        captured = await request.json();
        return HttpResponse.json(docFixture);
      }),
    );
    await getTool('create_document').handler(makeCtx(), { name: 'New Doc' });
    expect((captured as { name: string }).name).toBe('New Doc');
  });
});

describe('list_document_pages', () => {
  it('GETs v3 /workspaces/{id}/docs/{docId}/pages', async () => {
    mswServer.use(
      http.get(`${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs/${DOC_ID}/pages`, () =>
        HttpResponse.json({ pages: [pageFixture] }),
      ),
    );
    const result = (await getTool('list_document_pages').handler(makeCtx(), {
      doc_id: DOC_ID,
    })) as { pages: unknown[] };
    expect(result.pages).toHaveLength(1);
  });
});

describe('get_document_pages', () => {
  it('GETs v3 /workspaces/{id}/docs/{docId}/pages/{pageId}', async () => {
    mswServer.use(
      http.get(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs/${DOC_ID}/pages/${PAGE_ID}`,
        () => HttpResponse.json(pageFixture),
      ),
    );
    const result = (await getTool('get_document_pages').handler(makeCtx(), {
      doc_id: DOC_ID,
      page_id: PAGE_ID,
    })) as typeof pageFixture;
    expect(result.id).toBe(PAGE_ID);
  });
});

describe('create_document_page', () => {
  it('POSTs to v3 /workspaces/{id}/docs/{docId}/pages', async () => {
    let captured: unknown;
    mswServer.use(
      http.post(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs/${DOC_ID}/pages`,
        async ({ request }) => {
          captured = await request.json();
          return HttpResponse.json(pageFixture);
        },
      ),
    );
    await getTool('create_document_page').handler(makeCtx(), {
      doc_id: DOC_ID,
      name: 'New Page',
      content: '# Hello',
    });
    expect((captured as { name: string }).name).toBe('New Page');
  });
});

describe('update_document_page', () => {
  it('PUTs to v3 /workspaces/{id}/docs/{docId}/pages/{pageId}', async () => {
    let captured: unknown;
    mswServer.use(
      http.put(
        `${BASE_V3}/workspaces/${FAKE_TEAM_ID}/docs/${DOC_ID}/pages/${PAGE_ID}`,
        async ({ request }) => {
          captured = await request.json();
          return HttpResponse.json(pageFixture);
        },
      ),
    );
    await getTool('update_document_page').handler(makeCtx(), {
      doc_id: DOC_ID,
      page_id: PAGE_ID,
      content: '# Updated',
    });
    expect((captured as { content: string }).content).toBe('# Updated');
  });
});
