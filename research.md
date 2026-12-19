# Research — Codegeist 2026 / TriageDesk (checked 20 Dec 2026)

## Event (sources checked 20 Dec 2026)
- Codegeist 2026 on Devpost: build on Forge, integrate ≥1 Atlassian product
  (Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo); $120k cash,
  33 places; closes 22 Dec 2026 12:00 PT = **23 Dec 2026 01:30 IST**.
  Submit: installation link + instructions, public YouTube demo <5 min,
  category, explanation of Forge use.
  https://codegeist2026.devpost.com/?utm_source=challengehub&utm_medium=portal_referral&utm_campaign=diksuchi_challengehub
- Category fit: **Apps for software teams**. India not on the excluded list
  (Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria,
  Sudan, Myanmar + OFAC) — per rules summaries checked 20 Dec 2026.
- Installation-link path: deploy to Forge production, enable Sharing in the
  developer console Distribution settings, copy the install link; unlicensed
  app; regenerating the link invalidates the old one for new installs.

## Forge platform (Atlassian docs, checked 20 Dec 2026)
- `jira:issuePanel` module: manifest `resource`, `resolver.function`,
  `render: native` for UI Kit, required `title` + `icon`.
  https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/
- Resolver: `new Resolver()`, `resolver.define(key, fn)`,
  `export const handler = resolver.getDefinitions()`; frontend calls
  `invoke(key, payload)` from `@forge/bridge`.
  https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/
- Jira REST from Forge: `api.asUser().requestJira(route`/rest/api/3/issue/${key}`)`
  from `@forge/api`; scope `read:jira-work`; search via
  `POST /rest/api/3/search/jql` with `{jql, fields, maxResults}`.
  https://developer.atlassian.com/platform/forge/read-jira-issues-with-a-rovo-mcp-tool/
  https://developer.atlassian.com/platform/forge/use-a-long-running-function
- UI Kit components from `@forge/react` (v10+): Stack, Inline, Text, Strong,
  Lozenge, SectionMessage, Button, Spinner, `useProductContext`
  (`context.extension.issue.key`).
  https://developer.atlassian.com/platform/forge/ui-kit/components/
- Custom UI alternative (static resource build) rejected: UI Kit gives native
  Atlassian look/theme with far less surface before the deadline.
  https://developer.atlassian.com/platform/forge/custom-ui/

## Competitive note
- A "Triage Copilot for Jira" entry already exists on Devpost (panel +
  duplicate JQL + writes). TriageDesk differentiates: **read-only** (one
  scope, no edits), **fully explainable** point-by-point score, **queue-level**
  view (P1/unassigned/stale/SLA counts + ranked top 5), and **evidence-based
  owner suggestion** (related-issue history discounted by current load).
  https://devpost.com/software/triage-copilot-for-jira

## Audience
Jira triage owners / tech leads running a daily queue pass: they need
"what first, who owns it, what breaches SLA" in seconds, inside the issue
they already have open — not another dashboard or an opaque AI verdict.
