import type { NextRequest } from "next/server";
import { verifyTelegramInitData } from "@/lib/telegramWebAppAuth";
import { loginOffice, logoutOffice } from "@/lib/officeStore";
import { json, officeToken, readOfficeJson, setOfficeCookie } from "@/lib/officeHttp";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Transport-level limits belong at the trusted reverse proxy; never trust a client-supplied IP.
// A bounded per-instance guard also limits verification bursts without storing IPs or Telegram data.
const g = globalThis as typeof globalThis & { __officeAuthRate?: { at: number; count: number } };
function limited() {
  const now = Date.now();
  if (!g.__officeAuthRate || now - g.__officeAuthRate.at >= 60000) g.__officeAuthRate = { at: now, count: 0 };
  return ++g.__officeAuthRate.count > 120;
}
export async function POST(req: NextRequest) {
  if (limited()) return json({ ok: false, reason: "rate_limited" }, 429);
  const botToken = process.env.OFFICE_TELEGRAM_BOT_TOKEN;
  if (!botToken) return json({ ok: false, reason: "telegram_auth_not_configured" }, 503);
  const body = await readOfficeJson(req);
  if (!body || typeof body.initData !== "string") return json({ ok: false, reason: "invalid_request" }, 400);
  const verified = verifyTelegramInitData(body.initData, botToken);
  if (!verified) return json({ ok: false, reason: "invalid_or_expired_init_data" }, 401);
  try {
    const login = await loginOffice(verified);
    if (!login) return json({ ok: false, reason: "launch_already_used" }, 409);
    return setOfficeCookie(json({ ok: true }), login.token);
  } catch { return json({ ok: false, reason: "office_unavailable" }, 503); }
}
export async function DELETE(req: NextRequest) {
  if (!(await readOfficeJson(req))) return json({ ok: false, reason: "invalid_request" }, 400);
  try {
    await logoutOffice(officeToken(req));
    return setOfficeCookie(json({ ok: true }), "", 0);
  } catch { return json({ ok: false, reason: "office_unavailable" }, 503); }
}
