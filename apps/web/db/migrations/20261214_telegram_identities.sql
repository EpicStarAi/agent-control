-- THE OFFICE Telegram Mini App identity mapping.
-- Safe additive migration; existing referral identities and sessions are unchanged.
CREATE TABLE IF NOT EXISTS telegram_identities (
  telegram_user_id bigint PRIMARY KEY,
  user_id text NOT NULL UNIQUE REFERENCES users(id),
  username text,
  first_name text,
  last_name text,
  language_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telegram_identities_user_idx ON telegram_identities(user_id);
