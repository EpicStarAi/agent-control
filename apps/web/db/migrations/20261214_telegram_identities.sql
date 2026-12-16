-- THE OFFICE: isolated player accounts; does not reference existing EPICGRAM tables.
-- Apply as the Office database owner before enabling the Mini App.
BEGIN;
CREATE TABLE IF NOT EXISTS office_players (
  id uuid PRIMARY KEY,
  telegram_user_id bigint NOT NULL UNIQUE,
  display_name text NOT NULL,
  alias text,
  public_rank boolean NOT NULL DEFAULT false,
  company_name text,
  business_type text,
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  coins integer NOT NULL DEFAULT 500 CHECK (coins >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS office_sessions (
  token_hash text PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES office_players(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS office_sessions_exp_idx ON office_sessions(expires_at);
CREATE TABLE IF NOT EXISTS office_login_proofs (
  proof text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS office_login_proofs_exp_idx ON office_login_proofs(expires_at);
CREATE TABLE IF NOT EXISTS office_mission_completions (
  player_id uuid NOT NULL REFERENCES office_players(id) ON DELETE CASCADE,
  mission_id text NOT NULL,
  choice text NOT NULL,
  xp integer NOT NULL CHECK (xp > 0),
  coins integer NOT NULL CHECK (coins >= 0),
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, mission_id)
);
CREATE INDEX IF NOT EXISTS office_public_rank_idx ON office_players(xp DESC, created_at, id) WHERE public_rank;
COMMIT;
