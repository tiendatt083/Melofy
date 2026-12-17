# REPO-REPAIR: Restore CI and frontend integration

## Scope

Repair the formatting failure on main and restore the test/deployment tooling removed from PR #17.

## Main branch

- Formatted render.yaml with the existing Prettier configuration; only quote style changed.
- Full repository Prettier check: passed locally on Windows, Node 24.18.0.
- CI build, typecheck, unit tests and PostgreSQL integration tests will run after push; their outcome must be checked separately.

## Environment

The referenced MASTER_PROMPT.md, MELOFY_Design_Report.pdf, TEAM_WORKFLOW.md and TASK_INDEX.md are absent from the current tracked repository. The repair follows AGENTS.md and the existing scripts without changing the stack or contracts.
