# TriageDesk privacy policy

TriageDesk is a read-only Atlassian Forge app for Jira. It requests a single
scope, `read:jira-work`, and reads the open issue and up to 50 open issues in
the same project, as the viewing user, to compute an explainable triage score
inside the issue panel.

- TriageDesk does not store personal data. It has no database, no Forge
  storage, and no external egress; issue data is processed in-memory by the
  Forge resolver and rendered in the panel.
- TriageDesk does not edit issues, send notifications, or share data with
  third parties.
- Uninstalling the app from a Jira site removes its access immediately.

Support: https://github.com/pintu544/codegeist-triagedesk/issues
