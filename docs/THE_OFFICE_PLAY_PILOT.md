# THE OFFICE — closed playable pilot

The pilot extends the Telegram-auth branch (#46). It is not a change to the live VPS site, the referral gate, or an operational workspace. The local demo stays available separately.

## Isolated setup
1. Use a separate staging hostname, PostgreSQL database, and Telegram test bot. Do not reuse production DB credentials, bot tokens, or working sessions.
2. Initialize the pre-existing auth schema first (for example, use the normal Telegram sign-in once on a clean test instance). Then apply `apps/web/db/migrations/20261215_office_play.sql` with the DB migration role. Do not apply it to the live database as part of reviewing this branch.
3. Set `THE_OFFICE_PLAY_ENABLED=1` only on the test instance. The default returns 404 from the game API. Configure the Mini App to open the HTTPS `/office-play` page. Use the existing server-side `TELEGRAM_BOT_TOKEN` and `DATABASE_URL` settings.
4. Before any wider rollout, restrict the isolated pilot ingress to the game UI, static assets, the game API and necessary auth routes. Verify a player session cannot use legacy operator, CRM, workspace or AI endpoints. Neither this branch nor #46 verifies all legacy permissions.
5. Run lint, tests and build from the repository root. On a phone, open the test Mini App, choose a company and a first objective, confirm +100 XP and see the company in the ranking. Reopen the app and verify the profile remains. Repeat the mission request: no second reward. Repeat with a second test account and check that neither can modify the other's company.

## Data boundaries
- The game derives XP from an immutable one-time claim, with the database unique key making concurrent requests idempotent. Client-supplied XP, balance, owner, and position are never used.
- Only DB-authenticated player accounts can use the pilot. The ranking discloses game company names, positions and XP to those players, not Telegram IDs or names.
- Company creation does not edit the separate operational workspace record. No payments, posts, outbound agent tasks or real Office Coins are issued.
- To stop the pilot, disable the feature flag; the staged data is retained.
