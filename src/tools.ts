// Tool registry shared by the stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getFilingDetails,
  InputError,
  REPO,
  searchClients,
  searchContributions,
  searchLobbyingFilings,
  searchRegistrants,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.0';

export const META = {
  alias: 'senate-lda-federal-lobbying',
  metaDescription:
    'Live U.S. Senate Lobbying Disclosure Act (LDA) API MCP server for lobbying filings, registrants, clients, LD-203 contributions, and filing details.',
  intro:
    'Live U.S. Senate Lobbying Disclosure Act (LDA) quarterly filings, lobbying registrants, clients, LD-203 political contribution reports, and full filing details read directly from lda.senate.gov.',
};

export const TOOL_INFO = [
  {
    name: 'search_lobbying_filings',
    blurb: 'Search U.S. Senate LDA quarterly lobbying filings by year, period, registrant, client, or issue.',
  },
  {
    name: 'search_registrants',
    blurb: 'Search registered federal lobbying firms and organizations by name or U.S. state.',
  },
  {
    name: 'search_clients',
    blurb: 'Search lobbying clients and their assigned registrants by client name or state.',
  },
  {
    name: 'search_contributions',
    blurb: 'Search semi-annual LD-203 political contribution disclosures by year, registrant, or honoree.',
  },
  {
    name: 'get_filing_details',
    blurb: 'Retrieve full lobbying activities, issue descriptions, agencies lobbied, and covered positions for a filing UUID.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream Senate LDA API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_lobbying_filings',
    {
      title: 'Search Senate LDA lobbying filings',
      description:
        'Search U.S. Senate Lobbying Disclosure Act (LDA) filings by filing year, period, registrant name, client name, or specific lobbying issue text.',
      inputSchema: {
        filing_year: z.number().int().min(1999).max(2035).optional().describe('Optional filing year (e.g. 2025).'),
        filing_period: z
          .enum(['first_quarter', 'second_quarter', 'third_quarter', 'fourth_quarter', 'mid_year', 'year_end'])
          .optional()
          .describe('Optional LDA filing period.'),
        registrant_name: z.string().optional().describe('Optional lobbying firm/registrant name filter.'),
        client_name: z.string().optional().describe('Optional client name filter.'),
        issue_code: z.string().optional().describe('Optional keyword or bill number in specific lobbying issues.'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum filings to return (1 to 25). Default 10.'),
      },
      annotations: { title: 'Search Senate LDA lobbying filings', ...RO },
    },
    wrap((a: any) => searchLobbyingFilings(fetchText, a))
  );

  server.registerTool(
    'search_registrants',
    {
      title: 'Search Senate LDA registrants',
      description:
        'Search registered U.S. federal lobbying firms and organizations by name or two-letter state code.',
      inputSchema: {
        name: z.string().optional().describe('Registrant name keyword (e.g. "Akin Gump", "Brownstein").'),
        state: z.string().optional().describe('Optional two-letter U.S. state code (e.g. "DC", "NY").'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum registrants to return (1 to 25). Default 10.'),
      },
      annotations: { title: 'Search Senate LDA registrants', ...RO },
    },
    wrap((a: any) => searchRegistrants(fetchText, a))
  );

  server.registerTool(
    'search_clients',
    {
      title: 'Search Senate LDA clients',
      description:
        'Search organizations that retain federal lobbyists by client name or two-letter state code.',
      inputSchema: {
        name: z.string().optional().describe('Client name keyword (e.g. "Amazon", "Boeing", "Pfizer").'),
        state: z.string().optional().describe('Optional two-letter U.S. state code (e.g. "CA", "WA").'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum clients to return (1 to 25). Default 10.'),
      },
      annotations: { title: 'Search Senate LDA clients', ...RO },
    },
    wrap((a: any) => searchClients(fetchText, a))
  );

  server.registerTool(
    'search_contributions',
    {
      title: 'Search Senate LD-203 political contributions',
      description:
        'Search semi-annual LD-203 political contribution reports disclosed by lobbyists and registrants.',
      inputSchema: {
        filing_year: z.number().int().min(1999).max(2035).optional().describe('Optional filing year (e.g. 2025).'),
        registrant_name: z.string().optional().describe('Optional registrant name filter.'),
        honoree_name: z.string().optional().describe('Optional contribution honoree name filter.'),
        limit: z.number().int().min(1).max(25).optional().describe('Maximum reports to return (1 to 25). Default 10.'),
      },
      annotations: { title: 'Search Senate LD-203 political contributions', ...RO },
    },
    wrap((a: any) => searchContributions(fetchText, a))
  );

  server.registerTool(
    'get_filing_details',
    {
      title: 'Get Senate LDA filing details',
      description:
        'Retrieve detailed lobbying activities, issue descriptions, lobbied government entities, and named lobbyists for a specific LDA filing UUID.',
      inputSchema: {
        filing_uuid: z.string().min(36).describe('UUID of the Senate LDA filing.'),
      },
      annotations: { title: 'Get Senate LDA filing details', ...RO },
    },
    wrap((a: any) => getFilingDetails(fetchText, a))
  );

  return server;
}
