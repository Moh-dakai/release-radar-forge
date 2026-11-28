# Release Radar - Rovo agent + MCP server for software teams (Atlassian Forge)

**Category:** Apps for Software Teams. **Bonus targets:** Best Agents (`rovo:agent` + reusable `rovo:action`), Best app with Atlassian MCP (`rovo:mcp`).

Ask "Is PROJ-123 safe to ship?" in Rovo Chat. The agent calls actions that read Jira/Confluence **as the asking user** and returns:
- a **deterministic risk score** (0-100) and verdict SHIP / SHIP WITH CARE / HOLD,
- the evidence behind it (unresolved blockers, open subtasks, staleness, unassigned, scope churn) with issue keys,
- related Confluence docs (specs, runbooks, postmortems).

**Why scoring is code, not LLM:** the score is reproducible and testable (`npm test`); the LLM only explains it. The agent prompt forbids inventing keys or links.

| Module | Purpose |
|---|---|
| `rovo:agent` release-radar-agent | conversational release-confidence assistant |
| `action` get-release-risk / get-sprint-health / find-related-docs | reusable tools other agents can call |
| `rovo:mcp` release-radar-mcp | exposes the same 3 actions at `https://mcp.atlassian.com/forge/<appId>` for external MCP clients (enable per site by an admin) |

Scopes: `read:jira-work`, `read:confluence-content.summary`, `search:confluence` (read-only).

## Setup (for judges / installation)
```bash
npm i -g @forge/cli && forge login
npm install
forge register           # writes a real app.id into manifest.yml
forge deploy -e development
forge install -e development   # choose Jira/Confluence + your site
forge install --upgrade        # after manifest changes
```
Then open Rovo -> Agents -> **Release Radar**. Share link: `forge install --share` / "Start sharing your app" in the developer console.
Admin: enable the MCP endpoint for your site, then connect an MCP client to the URL above.

## Tests
`npm test` - unit tests for scoring and sprint-health logic (no network).

## Limitations (honest)
Heuristic weights are a starting point, not a prediction of defects. Sprint field/flag semantics vary per Jira site. Teamwork Graph is not integrated in this version. Built with AI assistance (Claude Code); no LLM calls inside the app.
