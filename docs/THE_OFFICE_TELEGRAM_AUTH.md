# THE OFFICE — Telegram Mini App authentication

## Endpoint

`POST /api/auth/telegram`

Request JSON:

```json
{ "initData": "<raw Telegram.WebApp.initData>" }
```

The client must send the raw `Telegram.WebApp.initData` string, not `initDataUnsafe` and not a parsed user object. The server validates Telegram's HMAC-SHA256 signature using the bot token, rejects stale/future `auth_date` values, and only then provisions or retrieves the Telegram identity.

On success, the endpoint sets the existing `epic_session` HttpOnly cookie and returns the user and workspace. The session token is never returned in JSON. PostgreSQL is mandatory for this flow; it deliberately does not use the filesystem auth fallback.

## Required server configuration

- `TELEGRAM_BOT_TOKEN`: token of the Telegram bot that owns the Mini App.
- `DATABASE_URL`: PostgreSQL connection string.

Never expose `TELEGRAM_BOT_TOKEN` through a `NEXT_PUBLIC_*` variable or client bundle.

## Identity and data behavior

- Telegram identity is stored in `telegram_identities`, keyed by Telegram numeric user ID.
- Existing referral accounts are not automatically linked to Telegram identities.
- First Telegram login creates a player user and a personal THE OFFICE workspace.
- Subsequent logins reuse the same user/workspace and rotate the session token.
- The session token is stored as SHA-256 hash in the existing `sessions` table.
- The endpoint does not create game XP, Coins, missions, or leaderboard records. Those are a separate server-authoritative gameplay slice.

The additive SQL migration is in `apps/web/db/migrations/20261214_telegram_identities.sql`. The current auth DB initializer also creates this table idempotently for installations using the existing runtime schema bootstrap.

## Local integration

From the Telegram Mini App client, POST `window.Telegram.WebApp.initData` to the endpoint with `Content-Type: application/json`. After success, call `GET /api/auth/session` to confirm the cookie-backed session. Do not treat a client-side Telegram ID or `initDataUnsafe.user` as proof of identity.
