import crypto from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { checkMission, levelFor, publicMissions } from "./officeGame";
import { telegramDisplayName, TELEGRAM_AUTH_MAX_AGE, type VerifiedTelegramInitData } from "./telegramWebAppAuth";

export const OFFICE_COOKIE = "office_session";
export const OFFICE_SESSION_SECONDS = 60 * 60 * 24 * 14;
const globalPool = globalThis as typeof globalThis & { __officePool?: Pool };
function pool() {
  const connectionString = process.env.OFFICE_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error("office_db_unconfigured");
  return globalPool.__officePool ??= new Pool({ connectionString, max: 4, connectionTimeoutMillis: 4000 });
}
const hash = (value: string) => crypto.createHash("sha256").update(value).digest("hex");
type PlayerRow = { id: string; display_name: string; alias: string | null; public_rank: boolean; company_name: string | null; business_type: string | null; xp: number; coins: number };
async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally { client.release(); }
}

export async function loginOffice(verified: VerifiedTelegramInitData) {
  return transaction(async c => {
    // One signed Telegram launch can exchange for a session only once, even across server processes.
    await c.query("DELETE FROM office_login_proofs WHERE expires_at < now()");
    const proof = await c.query("INSERT INTO office_login_proofs(proof,expires_at) VALUES($1,to_timestamp($2)) ON CONFLICT DO NOTHING RETURNING proof",
      [verified.proof, verified.authDate + TELEGRAM_AUTH_MAX_AGE + 60]);
    if (!proof.rowCount) return null;
    const player = (await c.query<PlayerRow>(
      "INSERT INTO office_players(id,telegram_user_id,display_name) VALUES($1,$2,$3) ON CONFLICT(telegram_user_id) DO UPDATE SET display_name=EXCLUDED.display_name RETURNING *",
      [crypto.randomUUID(), String(verified.user.id), telegramDisplayName(verified.user)]
    )).rows[0];
    await c.query("DELETE FROM office_sessions WHERE expires_at < now()");
    const token = crypto.randomBytes(32).toString("hex");
    await c.query("INSERT INTO office_sessions(token_hash,player_id,expires_at) VALUES($1,$2,now()+($3 * interval '1 second'))",
      [hash(token), player.id, OFFICE_SESSION_SECONDS]);
    return { token };
  });
}

async function findPlayer(c: PoolClient, token: string, lock = false) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const r = await c.query<PlayerRow>(
    "SELECT p.* FROM office_players p JOIN office_sessions s ON s.player_id=p.id WHERE s.token_hash=$1 AND s.expires_at>now()" + (lock ? " FOR UPDATE OF p" : ""),
    [hash(token)]);
  return r.rows[0] ?? null;
}
async function state(c: PoolClient, p: PlayerRow) {
  const done = (await c.query<{ mission_id: string }>("SELECT mission_id FROM office_mission_completions WHERE player_id=$1", [p.id])).rows.map(r => r.mission_id);
  return { player: { displayName: p.display_name, alias: p.alias, publicRank: p.public_rank, companyName: p.company_name, businessType: p.business_type,
    xp: p.xp, coins: p.coins, level: levelFor(p.xp) }, missions: publicMissions(done, Boolean(p.company_name)) };
}
export async function getOfficeState(token: string) {
  return transaction(async c => {
    const p = await findPlayer(c, token, true);
    return p ? state(c, p) : null;
  });
}
export async function updateOfficeProfile(token: string, input: { alias: string; publicRank: boolean; companyName: string; businessType: string }) {
  return transaction(async c => {
    const p = await findPlayer(c, token, true);
    if (!p) return null;
    const updated = (await c.query<PlayerRow>("UPDATE office_players SET alias=$2,public_rank=$3,company_name=$4,business_type=$5 WHERE id=$1 RETURNING *",
      [p.id, input.alias, input.publicRank, input.companyName, input.businessType])).rows[0];
    return state(c, updated);
  });
}
export async function completeOfficeMission(token: string, id: string, choice: string) {
  return transaction(async c => {
    const p = await findPlayer(c, token, true);
    if (!p) return null;
    const completed = (await c.query<{ mission_id: string }>("SELECT mission_id FROM office_mission_completions WHERE player_id=$1", [p.id])).rows.map(r => r.mission_id);
    const verdict = checkMission(id, choice, completed, Boolean(p.company_name));
    if (!verdict.ok) return { ok: false as const, reason: verdict.reason };
    if (verdict.already) return { ok: true as const, already: true, state: await state(c, p) };
    const m = verdict.mission;
    const inserted = await c.query("INSERT INTO office_mission_completions(player_id,mission_id,choice,xp,coins) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING mission_id",
      [p.id, m.id, choice, m.xp, m.coins]);
    if (!inserted.rowCount) return { ok: true as const, already: true, state: await state(c, p) };
    const updated = (await c.query<PlayerRow>("UPDATE office_players SET xp=xp+$2,coins=coins+$3 WHERE id=$1 RETURNING *", [p.id, m.xp, m.coins])).rows[0];
    return { ok: true as const, already: false, state: await state(c, updated) };
  });
}
export async function officeLeaderboard() {
  const rows = (await pool().query<{ alias: string; xp: number }>(
    "SELECT alias,xp FROM office_players WHERE public_rank=true AND alias IS NOT NULL ORDER BY xp DESC,created_at ASC,id ASC LIMIT 100")).rows;
  return rows.map((p, i) => ({ rank: i + 1, alias: p.alias, xp: p.xp, level: levelFor(p.xp) }));
}
export async function logoutOffice(token: string) {
  if (/^[a-f0-9]{64}$/.test(token)) await pool().query("DELETE FROM office_sessions WHERE token_hash=$1", [hash(token)]);
}
