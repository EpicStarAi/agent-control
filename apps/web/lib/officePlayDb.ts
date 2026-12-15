import { Pool } from "pg";
import { STARTER_MISSION, type Objective, type OfficePlayState, type Sector } from "@/lib/officePlay";

const gameGlobal = globalThis as typeof globalThis & { officeGamePool?: Pool };
function db() {
  if (!process.env.DATABASE_URL) throw new Error("Office play requires PostgreSQL");
  return gameGlobal.officeGamePool ??= new Pool({
    connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 4000,
  });
}

export async function createGameCompany(userId: string, name: string, sector: Sector) {
  await db().query(
    "INSERT INTO office_game_companies(user_id,name,sector) VALUES($1,$2,$3) ON CONFLICT(user_id) DO NOTHING",
    [userId, name, sector],
  );
}

export async function claimStarterMission(userId: string, objective: Objective) {
  const p = db();
  // The database primary key is the arbiter for simultaneous/replayed requests.
  const result = await p.query(
    `INSERT INTO office_game_mission_claims(user_id,mission_key,objective,xp)
      SELECT user_id,$2,$3,$4 FROM office_game_companies WHERE user_id=$1
      ON CONFLICT(user_id,mission_key) DO NOTHING RETURNING xp`,
    [userId, STARTER_MISSION.key, objective, STARTER_MISSION.xp],
  );
  if (result.rowCount) return "awarded";
  const company = await p.query("SELECT 1 FROM office_game_companies WHERE user_id=$1", [userId]);
  return company.rowCount ? "claimed" : "company_required";
}

export async function getOfficePlay(userId: string): Promise<OfficePlayState> {
  // One SQL snapshot keeps the profile and ranking consistent during concurrent play.
  const result = await db().query<{ company: OfficePlayState["company"]; objective: Objective | null; xp: number; leaderboard: OfficePlayState["leaderboard"] }>(
    `WITH ranked AS (
       SELECT c.user_id, c.name, m.xp,
              row_number() OVER (ORDER BY m.xp DESC, m.claimed_at ASC, c.user_id ASC)::int AS position
         FROM office_game_companies c JOIN office_game_mission_claims m ON m.user_id = c.user_id
        WHERE m.mission_key = $2
     )
     SELECT (SELECT jsonb_build_object('name',name,'sector',sector) FROM office_game_companies WHERE user_id=$1) AS company,
            (SELECT objective FROM office_game_mission_claims WHERE user_id=$1 AND mission_key=$2) AS objective,
            COALESCE((SELECT xp FROM ranked WHERE user_id=$1),0)::int AS xp,
            COALESCE((SELECT jsonb_agg(jsonb_build_object(
              'position',position,'company',name,'xp',xp,'mine',user_id=$1
            ) ORDER BY position) FROM ranked WHERE position <= 50 OR user_id=$1), '[]'::jsonb) AS leaderboard`,
    [userId, STARTER_MISSION.key],
  );
  const { company, objective, xp, leaderboard } = result.rows[0];
  return { company, xp, leaderboard, mission: { claimed: objective !== null, objective, reward: STARTER_MISSION.xp } };
}
