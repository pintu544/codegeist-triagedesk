# DESIGN — TriageDesk
## Audience research (20 Dec 2026)
Jira triage users live in the issue view and board; Atlassian's design
language = UI Kit components (Lozenge status pills, SectionMessage callouts,
Stack/Inline spacing, native light/dark theme). Using `@forge/react` UI Kit
makes the panel look like Jira itself — the trust signal this audience wants —
instead of a foreign-looking Custom UI iframe. Copy is terse, verb-first,
numbers before adjectives ("P1 · 86/100 · SLA due in 12h").
## Architecture
- `src/lib/triage.js` pure engine (score/duplicates/owner/queue) — shared by
  resolver, tests, preview. No I/O, deterministic for fixed `now`.
- `src/resolvers/index.js` Forge resolver: Jira REST reads only, maps fields,
  honest synthetic fallback with mode flag the UI surfaces as a warning.
- `src/frontend/index.jsx` UI Kit panel: band lozenge, reasons, owner,
  duplicates, queue glance, re-run button.
- `preview/` static mirror (Atlassian-blue, lozenge bands) running the same
  engine on labelled synthetic data — for judges/teammates without Jira.
## Scoring rubric
Priority ≤40, age ≤20, stale ≤15, unassigned 15, SLA ≤25, hot labels ≤24,
discussion/links ≤10; capped 100. Bands P1≥70 P2≥50 P3≥30 else P4.
