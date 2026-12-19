# TriageDesk — explainable issue triage for Jira (Atlassian Forge)

A read-only Forge app for Codegeist 2026 (Apps for software teams). Open any
Jira issue and TriageDesk shows, inside the issue panel:

- a 0–100 triage score and P1–P4 band, with **every point explained**
  (priority, age, staleness, unassigned, SLA proximity, hot labels, activity)
- SLA risk and stale flags
- possible duplicates (summary similarity)
- an evidence-based owner suggestion (related-issue history vs current load)
- the project queue at a glance: P1 / unassigned / stale / SLA-risk counts
  and the five highest-scored open issues

No AI black box, no edits, no data leaving Atlassian: one scope
(`read:jira-work`), `asUser()` reads, deterministic logic with unit tests.

## Preview (synthetic data)
A static mirror at https://codegeist-triagedesk-preview.vercel.app running the same engine on invented demo issues is deployed
separately and labelled as synthetic. The real app runs inside Jira.

## Install on your Jira site (judges / teammates)
1. Get a free Atlassian Cloud developer licence/site and the Forge CLI:
   `npm install -g @forge/cli`, then `forge login`.
2. In this repo: `npm install`.
3. Register the app under your account so `manifest.yml` gets your app id
   (the checked-in id is a placeholder): `forge register`
   (follow the CLI prompts; verify the id in `manifest.yml` changed).
4. Deploy: `forge deploy` (use `--environment production` for the
   shareable build).
5. Install on your site: `forge install` and pick your Jira site;
   approve the single `read:jira-work` scope.
6. Open any issue → TriageDesk panel. To share with judges: developer
   console → your app → Distribution → enable Sharing → copy the
   installation link (regenerating it invalidates the previous link).

## Develop / test
- `npm test` — 9 unit tests over the pure triage engine (Node ≥22).
- Engine: `src/lib/triage.js`; synthetic seed: `src/lib/seed.js`
  (labelled demo data only); resolver: `src/resolvers/index.js`;
  UI Kit panel: `src/frontend/index.jsx`; manifest: `manifest.yml`.
- Spec pack: `spec/` + `research.md` (sources checked 20 Dec 2026).

## Honest limits
Duplicate detection is summary-token similarity, not semantic search.
Owner suggestion uses only the fetched queue (≤50 open issues). SLA uses the
issue due date; teams with custom SLA fields would map them in the resolver.
