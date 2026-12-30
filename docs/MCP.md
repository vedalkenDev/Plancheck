# PlanCheck tools for the private pilot

An assistant supplies measurements. PlanCheck checks stairs and glazing using the drawing audit’s rules, or explains any checklist ID. No PDF upload. This is a pre-submission aid only. It does not provide sign-off or municipal approval.

## Build and connect

Run `npm ci` and `npm run mcp:build`. Copy **only** `build/plancheck-mcp.cjs` to a trusted tester with Node 22. The file contains our rules in readable form. Run it with `node /absolute/path/plancheck-mcp.cjs` from any directory. During development, `npm run --silent mcp` runs the source. Stdout is reserved for MCP.

| Connection | Setup |
| --- | --- |
| Local MCP over stdio | [Claude Code](https://code.claude.com/docs/en/mcp) uses `claude mcp add --transport stdio plancheck -- node /absolute/path/plancheck-mcp.cjs`. [Codex](https://developers.openai.com/codex/mcp/) uses `codex mcp add plancheck -- node /absolute/path/plancheck-mcp.cjs`. |
| Local MCP with a settings file | Merge the JSON below into [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers) under Settings → Developer → Edit Config, or [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) in `~/.gemini/settings.json`. Restart the client. |
| Remote MCP with a key | Use Streamable HTTP at `/api/mcp`. Send `Authorization: Bearer <tester-key>` with each request. See the Codex example below. |
| REST / OpenAPI | Import public `GET /api/v1/openapi.json` or POST JSON to `/api/v1/check-stairs`, `/api/v1/check-glazing` or `/api/v1/explain-check` with the same bearer header. Responses contain `text` and structured `data`. |
| Hosted web apps | No hosted PlanCheck service or OAuth sign-in exists yet. [ChatGPT web](https://developers.openai.com/apps-sdk/build/auth/) needs a reachable HTTPS service and OAuth for authenticated sign-in. [Claude.ai](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) also documents a bearer-key option for remote connectors where available. Neither can launch this local file. |

Local settings (use the full path to Node if the app cannot find it)

```json
{"mcpServers":{"plancheck":{"command":"node","args":["/absolute/path/plancheck-mcp.cjs"]}}}
```

For a local HTTP test, supply `PLANCHECK_TESTER_KEY` to the client process securely and use this Codex configuration. Choose one connection per client. Use HTTPS beyond loopback.

```toml
[mcp_servers.plancheck]
url = "http://127.0.0.1:43173/api/mcp"
bearer_token_env_var = "PLANCHECK_TESTER_KEY"
```

## Private HTTP access

1. Run `npm run mcp:key` privately once per tester. It prints a random key and its SHA-256 hash once. Give the key only to that tester through a secure channel. Keep it out of source files, prompts, logs and URLs.
2. Set the server variable `PLANCHECK_API_KEY_HASHES` to comma-separated entries such as `alex:<64 hex digits>,sam:<64 hex digits>`. Use unique labels and hashes. Remove one entry and restart to revoke it. Missing or malformed configuration returns 503. An absent or invalid key returns 401. The website login cookie grants no access.
3. For clients sending an Origin header, set `PLANCHECK_API_ORIGIN` to the exact trusted origin, e.g. `http://127.0.0.1:43173`. Other supplied origins get 403. JSON bodies are limited to 64 KiB. Run `npm run build`, then `npm start`. Add rate limiting and review access controls and infrastructure logging before public launch. No rate limiter is included.

## Try asking

- “Check stairs A and B. A has a 200.4 mm riser and 240 mm going. B has a 180 mm riser. Ask for anything missing.”
- “Check Ground with 100 m² nett floor and six W1 windows at 2000 × 1500 mm. First has 80 m² nett floor and 12 m² glazing. Show the working and any cuts.”
- “Explain the PlanCheck parking result ‘4 bays provided, 5 required’. Did it check my local zoning scheme?”

## Scope and privacy

The tools store no inputs, send no telemetry and make no outbound calls. Remote requests reach the PlanCheck host. Your AI provider sees what you type and may receive tool results. Use anonymous labels and leave identifying drawing details out.

- Supply unique labels. Missing, conflicting or implausible measurements give `review`. A failure takes priority in the summary, then a review. Read every row. Malformed requests return errors.
- A stair pass covers only riser and going. Glazing uses overall window dimensions or one supplied total per storey. Above 15% the simplified path fails. SANS 204 is an alternative and is not evaluated. These tools use unrounded inputs. PDF extraction still rounds drawing readings and can rely on notes.
- The SDK client was tested against an isolated Node 22 bundle and a local production Next build. `npm test` builds the bundle. After `npm run build`, run `npm run test:mcp:http` for transport parity, access checks and OpenAPI validation with temporary keys. Claude Code and Codex were each tried once over local stdio. No other named client, hosted service or OAuth flow was tested.
- Open question: the 15% glazing limit follows the 2011 edition of SANS 10400-XA. Secondary sources say the 2021 edition allows 20%. Confirm it against the current standard before giving these tools to architects.
