# THE OFFICE — Online Simulation MVP

## Launch
1. Use a dedicated Telegram bot for THE OFFICE via BotFather. Keep the token in server environment variable OFFICE_TELEGRAM_BOT_TOKEN. Never use a NEXT_PUBLIC variable or commit a token.
2. Provision PostgreSQL (prefer a separate database and least-privilege Office DB role). Configure OFFICE_DATABASE_URL, or DATABASE_URL if deliberately sharing the DB.
3. Apply apps/web/db/migrations/20261214_telegram_identities.sql as schema owner before enabling the route (psql "$OFFICE_DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/web/db/migrations/20261214_telegram_identities.sql).
4. Build and deploy via the existing deployment pipeline. Set the dedicated Mini App URL to the HTTPS deployment's /office-play route.
5. Open the Mini App from Telegram. Click "Войти через Telegram", enter a pseudonym/company/sector and save; complete the four introductory simulation missions. Launch from a second device and verify persistence. Try re-sending a mission request; rewards must not change after completion.

## API
- POST /api/office/auth: JSON with raw Telegram.WebApp.initData; validates HMAC, freshness (5 minutes), rejects duplicate fields and consumed launch proofs. Returns only success; dedicated HttpOnly Secure (production) SameSite=Strict cookie, path /api/office. Reopening the Mini App starts a new launch if the old proof was consumed. DELETE logs out by revoking that session.
- GET /api/office/state: authenticated player, private company profile and mission state.
- PATCH /api/office/state: alias, companyName, businessType, publicRank; no user ID writable.
- POST /api/office/state: missionId and choice. Server validates prerequisite and answer, grants fixed rewards once in one PostgreSQL transaction with player row lock and unique completion constraint. No client-supplied XP accepted.
- GET /api/office/leaderboard: top 100 opted-in aliases, XP, level, deterministic rank. No Telegram IDs, real names, company names or session data.
- JSON mutations require application/json and reject cross-site requests; responses no-store. Use upstream request limits at a trusted proxy; the authentication route also has a bounded per-instance burst guard. No filesystem fallback.

## Boundaries
Office identities and session tokens do not reference or authorize existing EPICGRAM users/workspaces/sessions. A game player must not be granted legacy runtime access. Login proofs are hashed and expire; session hashes expire after 14 days. Expired records are pruned on login. The migration is explicit rather than making schema changes from public requests. Do not deploy the superseded /api/auth/telegram implementation.

This is a guided simulation, not a connected AI Director or production workflow. The first four missions are static onboarding decisions; future missions need server-verified task evidence and sector-specific scenarios. Workspace mode stays isolated, and /sims-office is still a local demo. No real tokens, monetary value, Wallet, MCP or real actions are enabled. Validate actual Telegram iOS, Android and desktop webview behavior before making registration public. If the chosen deployment has cross-origin embedding, test cookie behavior rather than weakening cross-site protection without review.
