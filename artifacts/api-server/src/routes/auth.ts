import { Router, type Request, type Response } from "express";
import {
  referralLogin,
  getSession,
  logout,
  SESSION_COOKIE,
  SESSION_TTL_MS,
} from "../lib/auth-db.js";

// ── /api/auth/* — Referral gate for EPICGRAM Web Client ───────────────────────
// Postgres is the sole source of truth. No file fallback. No master bypass.
// Codes and tokens are never logged — only their SHA-256 hashes are stored.

const router = Router();

// Simple in-process rate limiter: 8 attempts per IP per minute.
const rl = new Map<string, { n: number; t: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const rec  = rl.get(ip) ?? { n: 0, t: now };
  if (now - rec.t > 60_000) { rec.n = 0; rec.t = now; }
  rec.n++;
  rl.set(ip, rec);
  return rec.n <= 8;
}

router.post("/auth/referral-login", async (req: Request, res: Response) => {
  const ip = (req.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim()
    ?? req.ip
    ?? "unknown";

  if (!checkRateLimit(ip)) {
    res.status(429).json({ ok: false, reason: "rate_limited" });
    return;
  }

  const rawCode = typeof req.body?.code === "string" ? (req.body.code as string) : "";

  try {
    const result = await referralLogin(rawCode);
    if (result.ok) {
      res.cookie(SESSION_COOKIE, result.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env["NODE_ENV"] === "production",
        path: "/",
        maxAge: Math.floor(SESSION_TTL_MS / 1000),
      });
      const { token: _token, ...safe } = result;
      res.status(200).json({ ...safe });
    } else {
      res.status(401).json(result);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[auth] referral-login error:", msg.replace(/password=[^ ]*/gi, "password=<redacted>"));
    res.status(503).json({ ok: false, reason: "service_unavailable" });
  }
});

router.get("/auth/session", async (req: Request, res: Response) => {
  const token = (req.cookies as Record<string, string | undefined>)?.[SESSION_COOKIE] ?? "";
  try {
    const s = await getSession(token);
    res.json(s);
  } catch {
    res.json({ authenticated: false });
  }
});

router.post("/auth/logout", async (req: Request, res: Response) => {
  const token = (req.cookies as Record<string, string | undefined>)?.[SESSION_COOKIE] ?? "";
  try { await logout(token); } catch { /* session already expired or DB unavailable */ }
  res.clearCookie(SESSION_COOKIE, { path: "/" });
  res.json({ ok: true });
});

export default router;
