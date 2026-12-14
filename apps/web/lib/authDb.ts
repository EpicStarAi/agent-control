import { sha256, newId, newToken, devReferralHash, SESSION_TTL_MS,
  type ReferralCode, type User, type Session, type Workspace } from "@/lib/auth";

// P30 Postgres adapter. CREATE TABLE IF NOT EXISTS + seed dev referral code from env only.
// NO DROP/DELETE (logout marks a session expired instead of deleting). Only hashes stored.
type Row = Record<string, unknown>;
type PgClient = { query: (t: string, p?: unknown[]) => Promise<{ rows: Row[] }>; release: () => void };
type PgPool = { query: (t: string, p?: unknown[]) => Promise<{ rows: Row[] }>; connect: () => Promise<PgClient> };
const g = globalThis as unknown as { __epicPgPool?: PgPool | null; __epicAuthInit?: Promise<void> };

export function enabled(): boolean { return Boolean(process.env.DATABASE_URL); }
async function loadPg(): Promise<any | null> { try { const n = "pg"; return await import(/* webpackIgnore: true */ n); } catch { return null; } }
async function pool(): Promise<PgPool | null> {
  if (!enabled()) return null;
  if (g.__epicPgPool) return g.__epicPgPool;
  const pg = await loadPg(); const Pool = pg?.Pool ?? pg?.default?.Pool; if (!Pool) { g.__epicPgPool = null; return null; }
  g.__epicPgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 4000 }) as PgPool;
  return g.__epicPgPool;
}
async function ensureInit(p: PgPool): Promise<void> {
  if (!g.__epicAuthInit) g.__epicAuthInit = (async () => {
    await p.query(`CREATE TABLE IF NOT EXISTS referral_codes (
      id text PRIMARY KEY, code_hash text UNIQUE, label text, status text DEFAULT 'active',
      max_uses int DEFAULT 1, used_count int DEFAULT 0, created_by text, created_at timestamptz DEFAULT now(), expires_at timestamptz)`);
    await p.query(`CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY, display_name text, role text DEFAULT 'owner', created_at timestamptz DEFAULT now())`);
    await p.query(`CREATE TABLE IF NOT EXISTS sessions (
      id text PRIMARY KEY, user_id text, token_hash text UNIQUE, expires_at timestamptz, created_at timestamptz DEFAULT now())`);
    await p.query(`CREATE TABLE IF NOT EXISTS workspaces (
      id text PRIMARY KEY, owner_user_id text, title text, created_at timestamptz DEFAULT now())`);
    await p.query(`CREATE TABLE IF NOT EXISTS referral_redemptions (
      id text PRIMARY KEY,
      referral_code_id text NOT NULL,
      user_id text NOT NULL UNIQUE,
      workspace_id text NOT NULL UNIQUE,
      redeemed_at timestamptz DEFAULT now())`);
    await p.query(`CREATE INDEX IF NOT EXISTS referral_redemptions_code_idx
      ON referral_redemptions(referral_code_id, redeemed_at DESC)`);
    await p.query(`CREATE TABLE IF NOT EXISTS telegram_identities (
      telegram_user_id bigint PRIMARY KEY,
      user_id text NOT NULL UNIQUE REFERENCES users(id),
      username text, first_name text, last_name text, language_code text,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await p.query(`CREATE INDEX IF NOT EXISTS telegram_identities_user_idx ON telegram_identities(user_id)`);
    const dev = devReferralHash();
    if (dev && Number((await p.query(`SELECT count(*)::int n FROM referral_codes`)).rows[0]?.n ?? 0) === 0)
      await p.query(`INSERT INTO referral_codes(id,code_hash,label,status,max_uses,used_count,created_by)
        VALUES($1,$2,'dev','active',50,0,'system') ON CONFLICT (code_hash) DO NOTHING`, [newId("rc"), dev]);
  })();
  return g.__epicAuthInit;
}
async function db(): Promise<PgPool> { const p = await pool(); if (!p) throw new Error("pg unavailable"); await ensureInit(p); return p; }

function uRow(r: any): User { return { id:r.id, displayName:r.display_name, role:r.role, createdAt:new Date(r.created_at).toISOString() }; }
function wRow(r: any): Workspace { return { id:r.id, ownerUserId:r.owner_user_id, title:r.title, createdAt:new Date(r.created_at).toISOString() }; }

export async function referralLogin(code: string): Promise<{ ok: boolean; reason?: string; token?: string; user?: User; workspace?: Workspace }> {
  const p = await db(); const client = await p.connect(); const h = sha256(code || "");
  try {
    await client.query("BEGIN");
    const r = (await client.query(`SELECT * FROM referral_codes WHERE code_hash=$1 FOR UPDATE`, [h])).rows[0] as any;
    if (!r) { await client.query("ROLLBACK"); return { ok: false, reason: "invalid" }; }
    if (r.status === "used") { await client.query("ROLLBACK"); return { ok: false, reason: "exhausted" }; }
    if (r.status !== "active") { await client.query("ROLLBACK"); return { ok: false, reason: "revoked" }; }
    if (r.expires_at && new Date(r.expires_at) < new Date()) { await client.query("ROLLBACK"); return { ok: false, reason: "expired" }; }
    if (Number(r.used_count) >= Number(r.max_uses)) { await client.query("ROLLBACK"); return { ok: false, reason: "exhausted" }; }

    const now = new Date(); const uid = newId("u"); const wid = newId("ws");
    await client.query(`INSERT INTO users(id,display_name,role,created_at) VALUES($1,'Operator','owner',$2)`, [uid, now.toISOString()]);
    await client.query(`INSERT INTO workspaces(id,owner_user_id,title,created_at) VALUES($1,$2,'Personal Workspace',$3)`, [wid, uid, now.toISOString()]);
    const nextUsed = Number(r.used_count) + 1;
    await client.query(`UPDATE referral_codes SET used_count=$2, status=CASE WHEN $2>=max_uses THEN 'used' ELSE status END WHERE id=$1`, [r.id, nextUsed]);
    const token = newToken(); const exp = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await client.query(`INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$2,$3,$4,$5)`, [newId("s"), uid, sha256(token), exp, now.toISOString()]);
    await client.query(`INSERT INTO referral_redemptions(id,referral_code_id,user_id,workspace_id,redeemed_at)
      VALUES($1,$2,$3,$4,$5)`, [newId("rr"), r.id, uid, wid, now.toISOString()]);
    const user = uRow((await client.query(`SELECT * FROM users WHERE id=$1`, [uid])).rows[0]);
    const workspace = wRow((await client.query(`SELECT * FROM workspaces WHERE id=$1`, [wid])).rows[0]);
    await client.query("COMMIT");
    return { ok: true, token, user, workspace };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
export async function telegramLogin(input: {
  telegramUserId: number; displayName: string; username?: string; firstName?: string;
  lastName?: string; languageCode?: string;
}): Promise<{ ok: true; token: string; user: User; workspace: Workspace }> {
  const p = await db();
  const client = await p.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT pg_advisory_xact_lock($1::bigint)`, [String(input.telegramUserId)]);
    const identity = (await client.query(
      `SELECT user_id FROM telegram_identities WHERE telegram_user_id=$1 FOR UPDATE`,
      [String(input.telegramUserId)]
    )).rows[0] as any;
    let uid = identity?.user_id as string | undefined;
    let user: User;
    let workspace: Workspace;
    if (uid) {
      const ur = (await client.query(`SELECT * FROM users WHERE id=$1`, [uid])).rows[0] as any;
      const wr = (await client.query(`SELECT * FROM workspaces WHERE owner_user_id=$1 ORDER BY created_at ASC LIMIT 1`, [uid])).rows[0] as any;
      if (!ur || !wr) throw new Error("telegram_identity_incomplete");
      await client.query(`UPDATE users SET display_name=$2 WHERE id=$1`, [uid, input.displayName]);
      await client.query(`UPDATE telegram_identities SET username=$2, first_name=$3, last_name=$4, language_code=$5, updated_at=now() WHERE telegram_user_id=$1`,
        [String(input.telegramUserId), input.username ?? null, input.firstName ?? null, input.lastName ?? null, input.languageCode ?? null]);
      user = uRow({ ...ur, display_name: input.displayName });
      workspace = wRow(wr);
    } else {
      uid = newId("u");
      const wid = newId("ws");
      const now = new Date().toISOString();
      await client.query(`INSERT INTO users(id,display_name,role,created_at) VALUES($1,$2,'player',$3)`, [uid, input.displayName, now]);
      await client.query(`INSERT INTO workspaces(id,owner_user_id,title,created_at) VALUES($1,$2,'THE OFFICE Company',$3)`, [wid, uid, now]);
      await client.query(`INSERT INTO telegram_identities(telegram_user_id,user_id,username,first_name,last_name,language_code)
        VALUES($1,$2,$3,$4,$5,$6)`,
        [String(input.telegramUserId), uid, input.username ?? null, input.firstName ?? null, input.lastName ?? null, input.languageCode ?? null]);
      user = { id: uid, displayName: input.displayName, role: "player", createdAt: now };
      workspace = { id: wid, ownerUserId: uid, title: "THE OFFICE Company", createdAt: now };
    }
    const token = newToken();
    const now = new Date().toISOString();
    const exp = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await client.query(`INSERT INTO sessions(id,user_id,token_hash,expires_at,created_at) VALUES($1,$2,$3,$4,$5)`,
      [newId("s"), uid, sha256(token), exp, now]);
    await client.query("COMMIT");
    return { ok: true, token, user, workspace };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
export async function getSession(token: string): Promise<{ authenticated: boolean; user?: User; workspace?: Workspace }> {
  if (!token) return { authenticated: false };
  const p = await db();
  const s = (await p.query(`SELECT * FROM sessions WHERE token_hash=$1`, [sha256(token)])).rows[0] as any;
  if (!s || new Date(s.expires_at) < new Date()) return { authenticated: false };
  const u = (await p.query(`SELECT * FROM users WHERE id=$1`, [s.user_id])).rows[0];
  const w = (await p.query(`SELECT * FROM workspaces WHERE owner_user_id=$1 ORDER BY created_at ASC LIMIT 1`, [s.user_id])).rows[0];
  return { authenticated: true, user: u ? uRow(u) : undefined, workspace: w ? wRow(w) : undefined };
}
export async function logout(token: string): Promise<{ ok: boolean }> {
  if (!token) return { ok: true };
  const p = await db();
  await p.query(`UPDATE sessions SET expires_at=now() WHERE token_hash=$1`, [sha256(token)]); // expire, no DELETE
  return { ok: true };
}
