# SPEC — TriageDesk (Codegeist 2026, Apps for software teams)
Forge UI Kit `jira:issuePanel` app. Resolver reads the open issue + up to 50
open project issues via Jira REST (`asUser`, `read:jira-work` only) and runs
deterministic triage: score 0–100 with per-point reasons, band P1–P4,
stale flag, SLA risk, duplicate candidates (summary similarity ≥0.5),
evidence-based owner suggestion, queue summary + ranked top 5.
Fallback: labelled synthetic demo data when no live issue is available.
Acceptance: unit tests pass; manifest valid shape per Forge docs; README
install steps; preview mirror labelled synthetic; no secrets, no writes.
Out of scope: editing issues, Rovo/LLM, Marketplace listing, Confluence.
