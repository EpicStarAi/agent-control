import { NextResponse } from "next/server";
import { telegramPlayerLogin } from "@/lib/authData";
import { SESSION_COOKIE, SESSION_TTL_MS } from "@/lib/auth";
import { telegramDisplayName, verifyTelegramInitData } from "@/lib/telegramWebAppAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const limits = (globalThis as unknown as { __officeTelegramAuthLimits?: Map<string, { count: number; startedAt: number }> });
limits.__officeTelegramAuthLimits ??= new Map();

function rateLimited(ip: string): boolean {
  const map = limits.__officeTelegramAuthLimits!;
  const now = Date.now();
  const entry = map.get(ip);
  if (!entry || now - entry.startedAt >= 60_000) {
    map.set(ip, { count: 1, startedAt: now });
    return false;
  }
  entry.count += 1;
  return entry.count > 20;
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, reason: "rate_limited" }, { status: 429 });
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return NextResponse.json({ ok: false, reason: "telegram_auth_not_configured" }, { status: 503 });
  }

  const body = await req.json().catch(() => null) as { initData?: unknown } | null;
  if (!body || typeof body.initData !== "string" || body.initData.length > 16_384) {
    return NextResponse.json({ ok: false, reason: "invalid_request" }, { status: 400 });
  }

  const verified = verifyTelegramInitData(body.initData, botToken);
  if (!verified) {
    return NextResponse.json({ ok: false, reason: "invalid_or_expired_init_data" }, { status: 401 });
  }

  try {
    const login = await telegramPlayerLogin({
      telegramUserId: verified.user.id,
      displayName: telegramDisplayName(verified.user),
      username: verified.user.username,
      firstName: verified.user.first_name,
      lastName: verified.user.last_name,
      languageCode: verified.user.language_code,
    });

    const response = NextResponse.json({
      ok: true,
      user: login.user,
      workspace: login.workspace,
      auth: "telegram-mini-app",
    });
    response.cookies.set(SESSION_COOKIE, login.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
    response.headers.set("cache-control", "private, no-store, max-age=0, must-revalidate");
    return response;
  } catch {
    return NextResponse.json({ ok: false, reason: "authentication_unavailable" }, { status: 503 });
  }
}
