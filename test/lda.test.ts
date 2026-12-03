import { describe, expect, it } from 'vitest';
import {
  getFilingDetails,
  InputError,
  normalizeUuid,
  normalizeYear,
  searchClients,
  searchContributions,
  searchLobbyingFilings,
  searchRegistrants,
} from '../src/core.js';
import worker, { normalizeProtocolVersion } from '../src/worker.js';
import { USER_AGENT } from '../src/fetch-node.js';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/sdk/types.js';
import type { FetchText } from '../src/types.js';

const UUID = '11111111-2222-3333-4444-555555555555';

const mockFetch: FetchText = async (url) => {
  if (url.includes(`/filings/${UUID}/`)) {
    return JSON.stringify({
      filing_uuid: UUID,
      filing_type_display: 'Q4 Report',
      filing_year: 2025,
      filing_period_display: '4th Quarter (Oct 1 - Dec 31)',
      dt_posted: '2026-01-20T14:00:00Z',
      income: '120000.00',
      registrant: { id: 10, name: 'Capitol Advisors LLC' },
      client: { id: 20, name: 'Acme Energy Corp' },
      lobbying_activities: [
        {
          general_issue_code: 'ENG',
          general_issue_code_display: 'Energy/Nuclear',
          description: 'Grid modernization legislation',
          government_entities: [{ name: 'SENATE' }, { name: 'HOUSE OF REPRESENTATIVES' }],
          lobbyists: [{ lobbyist: { first_name: 'Jane', last_name: 'Doe' }, covered_position: 'Former Chief of Staff' }],
        },
      ],
    });
  }
  if (url.includes('/filings/?')) {
    return JSON.stringify({
      count: 42,
      results: [
        {
          filing_uuid: UUID,
          filing_type_display: 'Q4 Report',
          filing_year: 2025,
          filing_period_display: '4th Quarter',
          income: '120000.00',
          registrant: { id: 10, name: 'Capitol Advisors LLC' },
          client: { id: 20, name: 'Acme Energy Corp' },
          lobbying_activities: [{ general_issue_code: 'ENG' }],
        },
      ],
    });
  }
  if (url.includes('/registrants/?')) {
    return JSON.stringify({
      count: 1,
      results: [{ id: 10, name: 'Capitol Advisors LLC', city: 'Washington', state_display: 'District of Columbia' }],
    });
  }
  if (url.includes('/clients/?')) {
    return JSON.stringify({
      count: 1,
      results: [{ id: 20, name: 'Acme Energy Corp', state_display: 'Texas', registrant: { name: 'Capitol Advisors LLC' } }],
    });
  }
  if (url.includes('/contributions/?')) {
    return JSON.stringify({
      count: 1,
      results: [
        {
          filing_uuid: UUID,
          filing_year: 2025,
          filing_period_display: 'Year-End',
          registrant: { name: 'Capitol Advisors LLC' },
          lobbyist: { first_name: 'Jane', last_name: 'Doe' },
          contribution_items: [{ payee_name: 'Senate PAC', honoree_name: 'Sen. Smith', amount: '2500.00' }],
        },
      ],
    });
  }
  throw new Error(`Unexpected URL: ${url}`);
};

describe('senate-lda-federal-lobbying-mcp', () => {
  it('uses polite User-Agent header', () => {
    expect(USER_AGENT).toBe('mcpstamp-lda/1.0 (hello@mcpstamp.com)');
  });

  it('validates UUIDs and filing years', () => {
    expect(normalizeUuid(UUID)).toBe(UUID);
    expect(() => normalizeUuid('not-a-uuid')).toThrow(InputError);
    expect(normalizeYear(2025)).toBe(2025);
    expect(() => normalizeYear(1980)).toThrow(InputError);
  });

  it('searches lobbying filings', async () => {
    const res = await searchLobbyingFilings(mockFetch, { filing_year: 2025, client_name: 'Acme' });
    expect(res.total_count).toBe(42);
    expect(res.filings[0].client_name).toBe('Acme Energy Corp');
  });

  it('searches registrants', async () => {
    const res = await searchRegistrants(mockFetch, { name: 'Capitol', state: 'DC' });
    expect(res.registrants[0].name).toBe('Capitol Advisors LLC');
  });

  it('searches clients', async () => {
    const res = await searchClients(mockFetch, { name: 'Acme' });
    expect(res.clients[0].registrant_name).toBe('Capitol Advisors LLC');
  });

  it('searches LD-203 contributions', async () => {
    const res = await searchContributions(mockFetch, { filing_year: 2025 });
    expect(res.reports[0].lobbyist_name).toBe('Jane Doe');
    expect(res.reports[0].contribution_count).toBe(1);
  });

  it('retrieves filing details with lobbyists and agencies', async () => {
    const res = await getFilingDetails(mockFetch, { filing_uuid: UUID });
    expect(res.lobbying_activities[0].government_entities).toEqual(['SENATE', 'HOUSE OF REPRESENTATIVES']);
    expect(res.lobbying_activities[0].lobbyists[0].name).toBe('Jane Doe');
  });

  it('normalizes future MCP protocol versions', () => {
    const req = new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'MCP-Protocol-Version': '2026-07-28' },
    });
    expect(normalizeProtocolVersion(req).headers.get('mcp-protocol-version')).toBe(LATEST_PROTOCOL_VERSION);
  });

  it('serves /health and rejects GET /mcp with 405', async () => {
    const h = await worker.fetch(new Request('https://example.com/health'));
    expect(h.status).toBe(200);
    const m = await worker.fetch(new Request('https://example.com/mcp'));
    expect(m.status).toBe(405);
  });

  it('handles MCP tools/list with Grade A readOnlyHint annotations', async () => {
    const listRes = await worker.fetch(
      new Request('https://example.com/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'MCP-Protocol-Version': '2026-07-28',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
      })
    );
    expect(listRes.status).toBe(200);
    const json = (await listRes.json()) as {
      result: { tools: Array<{ name: string; annotations?: { readOnlyHint?: boolean } }> };
    };
    expect(json.result.tools.map((t) => t.name)).toEqual([
      'search_lobbying_filings',
      'search_registrants',
      'search_clients',
      'search_contributions',
      'get_filing_details',
    ]);
    for (const t of json.result.tools) {
      expect(t.annotations?.readOnlyHint).toBe(true);
    }
  });
});
