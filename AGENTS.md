<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Keep the main conversation concise

For substantial Plancheck tasks, delegate the investigation, implementation and verification to one Codex subagent using `gpt-6.3-astra`. Keep large file reads and logs in the subagent's context. Ask it to return a short summary of changes, test results and unresolved issues. The parent reviews the relevant changes and reports the outcome. Subagents should work directly without further delegation.

For code navigation, start with `graphify query "SymbolName" --budget 500` when the local graph exists. Read the relevant source lines to verify the result. Refresh stale data with `bash graphify-out/refresh.sh` if available.

## PlanCheck identity

For visual, marketing or report work, read [DESIGN.md](DESIGN.md) and [brand.json](brand.json). Use the listed assets and check both colour themes.
