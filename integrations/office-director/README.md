# OFFICE DIRECTOR — web pilot

An additive right-panel chat for the deployed Agent Office frontend, using its existing authenticated DICTATOR routes. Telegram CONNECT HUB remains independent; both use the same durable queue. No new token, network port, API service or Telegram poller.

- WORKSPACE: chat with Hermes via `/api/dictator/jobs`. The Director is prompted to conduct discovery and propose a plan. Only the explicit "Передать команде" confirmation submits `/api/dictator/plans`, with five steps and tools disabled. Polls actual job IDs and planner child jobs. Safe retry reuses idempotency key.
- SIMULATION: deterministic training conversation and educational role cards; never submits or polls real jobs. Separate conversation state.
- The transcript is scoped to the current browser tab (sessionStorage, survives reload); job records/results persist in DICTATOR. No Telegram transcript sync, attachments, or new platform connectors in this iteration.
- Office role names map to the actual planner enum: AI OPERATOR → operator, AI MANAGER → analyst. Other roles retain their distinct presentation labels. Roles are planner assignments, not independently provisioned agent runtimes. No changes to the existing authorization model.
- Original visualization and team/usage/activity cards remain; telemetry is collapsible.

Tests: `node --test integrations/office-director/director-core.test.mjs`

Deploy on the existing Office checkout only:
```sh
python3 integrations/office-director/install.py --root /opt/agent-office --apply
```
Installer saves original index, overwritten source files, and previous dist under `/opt/agent-office/backups/director-*`. A fresh Vite build must succeed before dist is replaced; failure restores original sources. No destructive git operations. Review installation output for backup path. Existing Office password/session required. Reopen or reload Office after deploy.
