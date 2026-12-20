# TriageDesk — explainable issue triage for Jira (Atlassian Forge)

**Demo video:** https://youtu.be/nZpDgmh-hp0

A read-only Forge app for Codegeist 2026 (Apps for software teams). Open any
Jira issue and TriageDesk shows, inside the issue panel:

- a 0–100 triage score and P1–P4 band, with **every point explained and
  summing to the displayed score** (priority, age, staleness, unassigned,
  due-date proximity, hot labels, activity; when raw points exceed 100 the
  score is capped and the points are scaled proportionally, labelled as such)
- due-date risk and stale flags (date-only due dates read as end-of-day in
  the viewer's timezone, IST by default; impossible dates like 30 Feb are
  flagged unreadable, never rolled over;
  unreadable dates are flagged, never guessed; Done/closed issues show
  "closed — no triage needed")
- possible duplicates (summary-token similarity, Unicode-aware)
- a related-issue owner suggestion (related-issue history vs current load;
  no suggestion when related owners are heavily loaded)
- a **queue sample** at a glance: up to 50 least-recently updated open
  issues, plus the current issue if it falls outside that sample — P1 /
  unassigned / stale / due-date-risk counts and the top 5 are sample-based,
  not whole-project totals, and are labelled that way (a full sample says
  the project *may* have more, unless the search response proves it)

No AI black box, no edits, no data leaving Atlassian: one scope
(`read:jira-work`), `asUser()` reads, deterministic logic with unit tests.

## Preview (synthetic data)
A static mirror at https://codegeist-triagedesk-preview.vercel.app running the same engine on invented demo issues is deployed
separately and labelled as synthetic. The real app runs inside Jira.

## Install on your Jira site (judges)
Use the installation link — do **not** register your own copy. You need a
Jira Cloud site where you are an admin; approve the single
`read:jira-work` scope, then open any issue → TriageDesk panel.

Installation link: https://developer.atlassian.com/console/install/fadef00d-e388-4a68-9b39-4acffd9828ce?signature=AYABeA6AhxVJpYLFwLOqO3WyYoAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBwBpMqjdQTprSv9czNf7RmgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMYHcQq6IgJGd3x4qAIBEIA7An5hhNsV0Vml1kQJ09g1Boyn96K9FUNGLUrXcKkvyPHE1MsEa2AkIP5feovwa3kqHI0ovuIpqmKS1AQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEz2tgnViaNQ9p77KBk%2BsBNAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDe90hy48Wa5dvYqtAgEQgDsp5nooMJBu8zPRUXi09swL7jBvZdEhR%2Bz0iSOKEmSjsM9bPRJ3vkMv1kmslP%2BT%2BvAEW%2FrICsBKB7TASAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAQxnCkdwfR8EwTdGPy62vyYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzGE3YxQqznv%2BjTdl8CARCAO4Df3RChdg8KEIsR4aOKmlXAE5DQa44%2FTI1inXgiw4fnFe52lXUvVuzIqoHYXdNMr3g60Yk3Y9Qidv9NAgAAAAAMAAAQAAAAAAAAAAAAAAAAALitP61exTGj3frwika8isf%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIK9S0USy%2F8hzsaNNnGvrozk33XClR%2FgGqtgQqH6C%2B%2FWtbVT%2FxyFnkArKciFQZauUAWM1vCIFqNUl8U9BRn0xo%2F4Tk%3D&product=jira

Seed recipe: create 3–4 issues with varied priority (one Highest +
unassigned + a hot label like `incident` + due date within 24h scores P1),
one near-duplicate summary pair, and one Done issue (shows "closed — no
triage needed"). No configuration needed.

## Build your own copy (developers only)
The checked-in `manifest.yml` app id is the real registered TriageDesk app
id, not a placeholder. To fork: `npm install -g @forge/cli`, `forge login`,
`npm install`, `forge register` (writes your own app id), `forge deploy`,
`forge install`.

## Develop / test
- `npm test` — 30 unit tests over the pure triage engine (Node ≥22).
- Engine: `src/lib/triage.js`; synthetic seed: `src/lib/seed.js`
  (labelled demo data only); resolver: `src/resolvers/index.js`;
  UI Kit panel: `src/frontend/index.jsx`; manifest: `manifest.yml`.
- Spec pack: `spec/` + `research.md` (sources checked 20 Dec 2026).

## Honest limits
Duplicate detection is summary-token similarity, not semantic search.
Owner suggestion, duplicates, counts and top-5 use only the fetched queue
sample (up to 50 least-recently updated open issues) and are labelled
sample-based. Due-date risk uses the issue due date (end-of-day in the
viewer's timezone for date-only values); teams with custom SLA fields would
map them in the resolver. Unknown/custom priorities are scored low and
labelled, never guessed. If the queue search fails, the panel says so
explicitly instead of presenting a 1-issue queue as the project; if the
issue itself cannot be read, the panel shows an error with retry — synthetic
demo data is never shown as a real issue's triage. Owner identity uses Jira
accountIds, so same-named people are never merged.
