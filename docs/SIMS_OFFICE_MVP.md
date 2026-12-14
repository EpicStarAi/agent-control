# SIMS OFFICE — Playable MVP

## Purpose
SIMS OFFICE is a game-like management layer for THE OFFICE WORKSPACE. This first milestone is a local simulation, not a production agent runtime.

## Route
- `/sims-office` — standalone playable prototype in the existing Next.js app.

## First playable loop
1. Start with a virtual company, 500 Office Coins, an office, and four starter characters.
2. Complete company missions.
3. Earn virtual Office Coins and XP.
4. Level up the company and Director character.
5. Hire additional AI Worker characters.
6. Upgrade the office.

## Persistence
Progress is stored in browser localStorage under `sims-office-save-v1`. It is device/browser-local and is not synced to the backend.

## Safety boundary
- Simulation Mode only.
- No Telegram messages are sent.
- No external tools, payments, or real agents are invoked.
- Office Coins and XP are fictional game values, not money or financial claims.
- Reset clears only this browser's local game save.

## Next milestones
1. Add onboarding and editable company profile.
2. Add departments, skill trees, research and event-driven scenarios.
3. Add a shared chat with a simulated Director.
4. Introduce backend persistence and authenticated player profiles.
5. Connect real agents only through an explicit Real Business Mode, with separate data, permissions, audit logs and approval gates.
6. Add Telegram bot gateway after the agent identity/permission model is stable.

## Product rule
A character's game level, personality and XP must never be presented as proof of real runtime capability. Real capabilities come only from verified tools, permissions and execution evidence.
