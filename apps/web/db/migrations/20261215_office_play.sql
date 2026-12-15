-- Simulation only. Run after the original auth schema has created users.
BEGIN;
CREATE TABLE IF NOT EXISTS office_game_companies (
  user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 48),
  sector text NOT NULL CHECK (sector IN ('commerce','media','automation')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS office_game_mission_claims (
  user_id text NOT NULL REFERENCES office_game_companies(user_id) ON DELETE CASCADE,
  mission_key text NOT NULL CHECK (mission_key = 'founder-plan-v1'),
  objective text NOT NULL CHECK (objective IN ('first-clients','first-offer','first-workflow')),
  xp integer NOT NULL CHECK (xp = 100),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mission_key)
);
COMMIT;
