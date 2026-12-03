# Senate LDA federal lobbying MCP

Live U.S. Senate Lobbying Disclosure Act (LDA) quarterly filings, registered lobbying firms, client lists, LD-203 political contribution reports, and full filing details from `lda.senate.gov` over Model Context Protocol (MCP). Public affairs teams, legal researchers, and compliance analysts can query federal lobbying disclosures with zero API keys and zero sign-up. It works right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://senate-lda-federal-lobbying-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_lobbying_filings` | Search quarterly LDA lobbying filings by year, period, registrant, client, or issue |
| `search_registrants` | Search registered federal lobbying firms and organizations by name or state |
| `search_clients` | Search organizations retaining federal lobbyists and their assigned registrants |
| `search_contributions` | Search semi-annual LD-203 political contribution reports by year, registrant, or honoree |
| `get_filing_details` | Retrieve full lobbying issues, agencies lobbied, and covered positions for a filing UUID |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "senate-lda-federal-lobbying": {
      "url": "https://senate-lda-federal-lobbying-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run this server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream call to `lda.senate.gov` uses a clear `User-Agent` header (`mcpstamp-lda/1.0 (hello@mcpstamp.com)`). Cloudflare edge caching applies strictly to HTTP 2xx answers, so transient upstream errors don't get stuck in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates protocol version `2026-07-28` cleanly to `2025-11-25`.

## More MCP Servers and Readiness Check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.senate-lda-federal-lobbying-mcp) with hosted commercial servers and priority endpoints.
