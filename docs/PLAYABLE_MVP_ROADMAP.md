# THE OFFICE — Playable MVP roadmap

## Product direction
Use PUBG Mobile as a reference for the engagement loop and information architecture: lobby, player profile, seasons, missions, ranks, achievements, inventory, events and social competition. Build original THE OFFICE art direction and business-simulation mechanics; do not copy PUBG assets, names, characters or screen layouts.

## Release 1 — playable foundation
1. Lobby and navigation.
2. Player registration and secure identity.
3. Server-side player/company profile.
4. Server-authoritative XP, virtual Coins and mission rewards.
5. Daily/weekly mission system.
6. Separate leaderboard for players and companies.
7. AI Director starter experience.

## Current implementation status
- `/sims-office`: existing localStorage-based simulation prototype.
- `/lobby`: new lobby UI reading the existing local demo save.
- `/leaderboard`: standalone leaderboard page with honest empty state.
- Registration, server persistence, verified rewards and live leaderboard are NOT implemented yet.
- No production deployment is implied by this branch.

## Non-negotiable rules
- Simulation data is not operational business data.
- XP and Office Coins are virtual, not money.
- Leaderboard scores must come from server-verified events, never client-submitted totals.
- No fake players or fabricated ranking positions.
- Owner/Founder is an administrative role, not an automatic leaderboard rank.
- Workspace actions require separate identity, permissions and approvals.
