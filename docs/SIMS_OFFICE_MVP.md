# SIMS OFFICE — Dual-mode MVP

## Purpose
SIMS OFFICE is the management interface for THE OFFICE WORKSPACE. It contains two deliberately separated modes in one application.

## Route
- `/sims-office` — standalone route in the existing Next.js app.
- The header mode switch selects Simulation or Workspace.

## Simulation Mode
1. Start with a virtual company, 500 Office Coins, an office, and four starter characters.
2. Complete company missions.
3. Earn virtual Office Coins and XP.
4. Level up the company and Director character.
5. Hire additional AI Worker characters.
6. Upgrade the office.
7. Talk to the scenario-based Director and draft a business profile.

Progress is stored in browser localStorage under `sims-office-save-v1`. It is device/browser-local and is not synced to the backend.

## Workspace Mode
The current UI is a safe preview of the real operating environment. It defines the main work areas:
- AI Director / command center.
- Departments and agent registry.
- Tasks, workflows and execution logs.
- MCP/API integration hub.
- Telegram communication gateway.
- Roles, permissions, approvals and audit.

**Workspace is not connected to live services yet.** It does not start agents, send Telegram messages, call MCP/API tools, or modify business systems. Live data and actions must be added through authenticated backend adapters.

## Safety and data separation
- Simulation and Workspace are separate modes; game state is not treated as operational data.
- Office Coins and XP are fictional values, not money or financial claims.
- Simulation reset clears only the browser's game save.
- Real operations require explicit Real Business Mode activation, authenticated identity, per-agent permissions, audit logs and approval gates for sensitive actions.
- Never infer real runtime capability from a character's game level, personality or XP. Real capabilities come only from verified tools, permissions and execution evidence.

## Next milestones
1. Implement authenticated Workspace connection to the existing agent backend, initially read-only.
2. Add live agent registry, health/status and activity logs.
3. Add task creation and delegation with approval gates.
4. Add MCP/API registry and scoped permissions.
5. Add Telegram gateway after agent identity and permission model is stable.
6. Add durable backend persistence for profiles, conversations and workspace state.
