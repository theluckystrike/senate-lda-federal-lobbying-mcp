// Pure business logic for the U.S. Senate Lobbying Disclosure Act (LDA) API (https://lda.senate.gov/api/v1/).
import type { FetchText } from './types.js';

export const REPO = 'senate-lda-federal-lobbying-mcp';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=worker.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

const API_BASE = 'https://lda.senate.gov/api/v1';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

export function normalizeUuid(uuid: string): string {
  const clean = uuid.trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean)) {
    throw new InputError('filing_uuid must be a valid UUID (e.g. "00000000-0000-0000-0000-000000000000").');
  }
  return clean;
}

export function normalizeYear(year?: number): number | undefined {
  if (year === undefined) return undefined;
  if (!Number.isInteger(year) || year < 1999 || year > 2035) {
    throw new InputError('filing_year must be an integer between 1999 and 2035.');
  }
  return year;
}

function parseJson<T>(raw: string, label: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error(`invalid JSON from Senate LDA ${label} endpoint`);
  }
}

export async function searchLobbyingFilings(
  fetchText: FetchText,
  args: {
    filing_year?: number;
    filing_period?: string;
    registrant_name?: string;
    client_name?: string;
    issue_code?: string;
    limit?: number;
  } = {}
) {
  const limit = Math.min(25, Math.max(1, args.limit ?? 10));
  const params = new URLSearchParams({ page_size: String(limit) });
  const year = normalizeYear(args.filing_year);
  if (year) params.set('filing_year', String(year));
  if (args.filing_period?.trim()) params.set('filing_period', args.filing_period.trim());
  if (args.registrant_name?.trim()) params.set('registrant_name', args.registrant_name.trim());
  if (args.client_name?.trim()) params.set('client_name', args.client_name.trim());
  if (args.issue_code?.trim()) params.set('filing_specific_lobbying_issues', args.issue_code.trim());

  const url = `${API_BASE}/filings/?${params.toString()}`;
  const data = parseJson<{
    count?: number;
    results?: Array<{
      filing_uuid: string;
      filing_type_display?: string;
      filing_year?: number;
      filing_period_display?: string;
      dt_posted?: string;
      income?: string | null;
      expenses?: string | null;
      registrant?: { id?: number; name?: string };
      client?: { id?: number; name?: string; state_display?: string };
      lobbying_activities?: Array<{ general_issue_code?: string; general_issue_code_display?: string }>;
    }>;
  }>(await fetchText(url, { cacheTtl: 1800 }), 'filings');

  const filings = (data.results ?? []).slice(0, limit).map((f) => ({
    filing_uuid: f.filing_uuid,
    filing_type: f.filing_type_display ?? null,
    filing_year: f.filing_year ?? null,
    filing_period: f.filing_period_display ?? null,
    dt_posted: f.dt_posted ?? null,
    income: f.income ?? null,
    expenses: f.expenses ?? null,
    registrant_name: f.registrant?.name ?? null,
    client_name: f.client?.name ?? null,
    issue_codes: (f.lobbying_activities ?? []).map((a) => a.general_issue_code).filter(Boolean),
  }));

  return {
    summary: `Found ${data.count ?? filings.length} Senate LDA lobbying filings (showing ${filings.length}).`,
    total_count: data.count ?? filings.length,
    count: filings.length,
    filings,
  };
}

export async function searchRegistrants(
  fetchText: FetchText,
  args: { name?: string; state?: string; limit?: number } = {}
) {
  const limit = Math.min(25, Math.max(1, args.limit ?? 10));
  const params = new URLSearchParams({ page_size: String(limit) });
  if (args.name?.trim()) params.set('registrant_name', args.name.trim());
  if (args.state?.trim()) params.set('state', args.state.trim().toUpperCase());

  const url = `${API_BASE}/registrants/?${params.toString()}`;
  const data = parseJson<{
    count?: number;
    results?: Array<{
      id: number;
      name?: string;
      description?: string;
      city?: string;
      state_display?: string;
      country_display?: string;
      dt_updated?: string;
    }>;
  }>(await fetchText(url, { cacheTtl: 3600 }), 'registrants');

  const registrants = (data.results ?? []).slice(0, limit).map((r) => ({
    id: r.id,
    name: r.name ?? null,
    description: r.description ?? null,
    city: r.city ?? null,
    state: r.state_display ?? null,
    country: r.country_display ?? null,
    dt_updated: r.dt_updated ?? null,
  }));

  return {
    summary: `Found ${data.count ?? registrants.length} Senate LDA registrants (showing ${registrants.length}).`,
    total_count: data.count ?? registrants.length,
    count: registrants.length,
    registrants,
  };
}

export async function searchClients(
  fetchText: FetchText,
  args: { name?: string; state?: string; limit?: number } = {}
) {
  const limit = Math.min(25, Math.max(1, args.limit ?? 10));
  const params = new URLSearchParams({ page_size: String(limit) });
  if (args.name?.trim()) params.set('client_name', args.name.trim());
  if (args.state?.trim()) params.set('client_state', args.state.trim().toUpperCase());

  const url = `${API_BASE}/clients/?${params.toString()}`;
  const data = parseJson<{
    count?: number;
    results?: Array<{
      id: number;
      name?: string;
      general_description?: string;
      state_display?: string;
      country_display?: string;
      registrant?: { id?: number; name?: string };
    }>;
  }>(await fetchText(url, { cacheTtl: 3600 }), 'clients');

  const clients = (data.results ?? []).slice(0, limit).map((c) => ({
    id: c.id,
    name: c.name ?? null,
    general_description: c.general_description ?? null,
    state: c.state_display ?? null,
    country: c.country_display ?? null,
    registrant_name: c.registrant?.name ?? null,
  }));

  return {
    summary: `Found ${data.count ?? clients.length} Senate LDA clients (showing ${clients.length}).`,
    total_count: data.count ?? clients.length,
    count: clients.length,
    clients,
  };
}

export async function searchContributions(
  fetchText: FetchText,
  args: { filing_year?: number; registrant_name?: string; honoree_name?: string; limit?: number } = {}
) {
  const limit = Math.min(25, Math.max(1, args.limit ?? 10));
  const params = new URLSearchParams({ page_size: String(limit) });
  const year = normalizeYear(args.filing_year);
  if (year) params.set('filing_year', String(year));
  if (args.registrant_name?.trim()) params.set('registrant_name', args.registrant_name.trim());
  if (args.honoree_name?.trim()) params.set('contribution_honoree', args.honoree_name.trim());

  const url = `${API_BASE}/contributions/?${params.toString()}`;
  const data = parseJson<{
    count?: number;
    results?: Array<{
      filing_uuid: string;
      filing_year?: number;
      filing_period_display?: string;
      dt_posted?: string;
      registrant?: { name?: string };
      lobbyist?: { first_name?: string; last_name?: string };
      contribution_items?: Array<{
        contribution_type_display?: string;
        payee_name?: string;
        honoree_name?: string;
        amount?: string;
        date?: string;
      }>;
    }>;
  }>(await fetchText(url, { cacheTtl: 1800 }), 'contributions');

  const reports = (data.results ?? []).slice(0, limit).map((r) => ({
    filing_uuid: r.filing_uuid,
    filing_year: r.filing_year ?? null,
    filing_period: r.filing_period_display ?? null,
    dt_posted: r.dt_posted ?? null,
    registrant_name: r.registrant?.name ?? null,
    lobbyist_name: r.lobbyist ? `${r.lobbyist.first_name ?? ''} ${r.lobbyist.last_name ?? ''}`.trim() : null,
    contribution_count: r.contribution_items?.length ?? 0,
    contribution_items: (r.contribution_items ?? []).slice(0, 5),
  }));

  return {
    summary: `Found ${data.count ?? reports.length} LD-203 contribution reports (showing ${reports.length}).`,
    total_count: data.count ?? reports.length,
    count: reports.length,
    reports,
  };
}

export async function getFilingDetails(fetchText: FetchText, args: { filing_uuid: string }) {
  const uuid = normalizeUuid(args.filing_uuid);
  const url = `${API_BASE}/filings/${uuid}/`;
  const f = parseJson<{
    filing_uuid: string;
    filing_type_display?: string;
    filing_year?: number;
    filing_period_display?: string;
    dt_posted?: string;
    income?: string | null;
    expenses?: string | null;
    filing_document_url?: string | null;
    registrant?: { id?: number; name?: string; description?: string };
    client?: { id?: number; name?: string; general_description?: string; state_display?: string };
    lobbying_activities?: Array<{
      general_issue_code?: string;
      general_issue_code_display?: string;
      description?: string;
      government_entities?: Array<{ name?: string }>;
      lobbyists?: Array<{ lobbyist?: { first_name?: string; last_name?: string }; covered_position?: string | null }>;
    }>;
  }>(await fetchText(url, { cacheTtl: 3600 }), 'filing-detail');

  return {
    summary: `LDA filing ${f.filing_uuid} (${f.filing_year ?? ''} ${f.filing_period_display ?? ''}): ${f.registrant?.name ?? 'unknown'} for ${f.client?.name ?? 'unknown'}.`,
    filing_uuid: f.filing_uuid,
    filing_type: f.filing_type_display ?? null,
    filing_year: f.filing_year ?? null,
    filing_period: f.filing_period_display ?? null,
    dt_posted: f.dt_posted ?? null,
    income: f.income ?? null,
    expenses: f.expenses ?? null,
    document_url: f.filing_document_url ?? null,
    registrant: f.registrant ?? null,
    client: f.client ?? null,
    lobbying_activities: (f.lobbying_activities ?? []).map((a) => ({
      issue_code: a.general_issue_code ?? null,
      issue_label: a.general_issue_code_display ?? null,
      description: a.description ?? null,
      government_entities: (a.government_entities ?? []).map((g) => g.name).filter(Boolean),
      lobbyists: (a.lobbyists ?? []).map((l) => ({
        name: `${l.lobbyist?.first_name ?? ''} ${l.lobbyist?.last_name ?? ''}`.trim(),
        covered_position: l.covered_position ?? null,
      })),
    })),
  };
}
