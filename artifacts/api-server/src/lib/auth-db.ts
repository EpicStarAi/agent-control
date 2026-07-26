import crypto from "node:crypto";
import { Pool } from "pg";

// Auth DB for EPICGRAM Web Client referral gate.
// Mirrors epicgram/apps/web/lib/authDb.ts — same schema, same hash approach.
// Only hashes are stored (SHA-256). Raw codes/tokens are never logged.

export const SESSION_COOKIE = "epic_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function sha256(s: string): string {
  return crypto.createHash("sha256").update(String(s)).digest("hex");
}
function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}
function newToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
export function devReferralHash(): string | null {
  const v = process.env["EPIC_DEV_REFERRAL"];
  return v ? sha256(v) : null;
}

// Module-level singleton — Pool is safe to share across requests.
const g = globalThis as unknown as { __apiAuthPool?: Pool; __apiAuthInit?: Promise<void> };

function getPool(): Pool {
  if (!process.env["DATABASE_URL"]) throw new Error("DATABASE_URL is not configured");
  if (!g.__apiAuthPool) {
    g.__apiAuthPool = new Pool({
      connectionString: process.env["DATABASE_URL"],
      max: 3,
      connectionTimeoutMillis: 4000,
    });
  }
  return g.__apiAuthPool;
}

async function ensureSchema(pool: Pool): Promise<void> {
  if (g.__apiAuthInit) return g.__apiAuthInit;
  g.__apiAuthInit = (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS referral_codes (
      id         text PRIMARY KEY,
      code_hash  text UNIQUE NOT NULL,
      label      text,
      status     text    DEFAULT 'active',
      max_uses   integer DEFAULT 1,
      used_count integer DEFAULT 0,
      created_by text,
      created_at timestamptz DEFAULT now(),
      expires_at timestamptz
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS users (
      id           text PRIMARY KEY,
      display_name text,
      role         text DEFAULT 'owner',
      created_at   timestamptz DEFAULT now()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS sessions (
      id         text PRIMARY KEY,
      user_id    text,
      token_hash text UNIQUE NOT NULL,
      expires_at timestamptz,
      created_at timestamptz DEFAULT now()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS workspaces (
      id            text PRIMARY KEY,
      owner_user_id text,
      title         text,
      created_at    timestamptz DEFAULT now()
    )`);

    // Seed one dev code when EPIC_DEV_REFERRAL is set and the table is empty.
    const devHash = devReferralHash();
    if (devHash) {
      const { rows } = await pool.query<{ n: string }>(`SELECT count(*)::text AS n FROM referral_codes`);
      if (rows[0] && Number(rows[0].n) === 0) {
        await pool.query(
          `INSERT INTO referral_codes(id, code_hash, label, status, max_uses, used_count, created_by)
           VALUES($1, $2, 'dev', 'active', 50, 0, 'system')
           ON CONFLICT (code_hash) DO NOTHING`,
          [newId("rc"), devHash],
        );
      }
    }
  })();
  return g.__apiAuthInit;
}

async function db(): Promise<Pool> {
  const pool = getPool(); // throws if DATABASE_URL absent
  await ensureSchema(pool);
  return pool;
}

// ── Public interface ──────────────────────────────────────────────────────────

export type LoginRes =
  | { ok: true;  token: string; user: UserInfo; workspace: WsInfo }
  | { ok: false; reason: string };

export interface UserInfo { id: string; displayName: string; role: string; }
export interface WsInfo  { id: string; title: string; }
export interface SessionRes { authenticated: boolean; user?: UserInfo; workspace?: WsInfo; }

export async function referralLogin(rawCode: string): Promise<LoginRes> {
  const pool = await db();
  const h = sha256(rawCode || "");
  const { rows } = await pool.query<{
    id: string; status: string; max_uses: string;
    used_count: string; expires_at: string | null;
  }>(`SELECT id, status, max_uses, used_count, expires_at
      FROM referral_codes WHERE code_hash = $1`, [h]);
  const r = rows[0];
  if (!r)                                                     return { ok: false, reason: "invalid"    };
  if (r.status !== "active")                                  return { ok: false, reason: "revoked"    };
  if (r.expires_at && new Date(r.expires_at) < new Date())   return { ok: false, reason: "expired"    };
  if (Number(r.used_count) >= Number(r.max_uses))             return { ok: false, reason: "exhausted"  };

  const now = new Date().toISOString();
  const uid = newId("u");
  const wid = newId("ws");

  await pool.query(
    `INSERT INTO users(id, display_name, role, created_at) VALUES($1, 'Operator', 'owner', $2)`,
    [uid, now],
  );
  await pool.query(
    `INSERT INTO workspaces(id, owner_user_id, title, created_at) VALUES($1, $2, 'Personal Workspace', $3)`,
    [wid, uid, now],
  );
  const nextUsed = Number(r.used_count) + 1;
  await pool.query(
    `UPDATE referral_codes
       SET used_count = $2,
           status = CASE WHEN $2 >= max_uses THEN 'used' ELSE status END
     WHERE id = $1`,
    [r.id, nextUsed],
  );

  const token = newToken();
  const exp   = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await pool.query(
    `INSERT INTO sessions(id, user_id, token_hash, expires_at, created_at)
     VALUES($1, $2, $3, $4, $5)`,
    [newId("s"), uid, sha256(token), exp, now],
  );

  return { ok: true, token, user: { id: uid, displayName: "Operator", role: "owner" }, workspace: { id: wid, title: "Personal Workspace" } };
}

export async function getSession(rawToken: string): Promise<SessionRes> {
  if (!rawToken) return { authenticated: false };
  const pool = await db();
  const { rows } = await pool.query<{
    user_id: string; display_name: string; role: string;
    expires_at: string; ws_id: string | null; ws_title: string | null;
  }>(`SELECT s.user_id, u.display_name, u.role, s.expires_at,
             w.id AS ws_id, w.title AS ws_title
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      LEFT JOIN workspaces w ON w.owner_user_id = s.user_id
      WHERE s.token_hash = $1`, [sha256(rawToken)]);
  const s = rows[0];
  if (!s || new Date(s.expires_at) < new Date()) return { authenticated: false };
  return {
    authenticated: true,
    user:      { id: s.user_id, displayName: s.display_name, role: s.role },
    workspace: s.ws_id ? { id: s.ws_id, title: s.ws_title! } : undefined,
  };
}

export async function logout(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const pool = await db();
  await pool.query(`UPDATE sessions SET expires_at = now() WHERE token_hash = $1`, [sha256(rawToken)]);
}
