import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { getSession } from "@/lib/authData";
import { OBJECTIVES, SECTORS, type Objective, type Sector } from "@/lib/officePlay";
import { claimStarterMission, createGameCompany, getOfficePlay } from "@/lib/officePlayDb";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function withPlayer(handler: (userId: string) => Promise<Response>) {
  if (process.env.THE_OFFICE_PLAY_ENABLED !== "1") return json({ error: "disabled" }, 404);
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return json({ error: "login_required" }, 401);
  try {
    const session = await getSession(token);
    if (!session.authenticated || !session.user) return json({ error: "login_required" }, 401);
    if (session.source !== "db" || session.user.role !== "player") return json({ error: "telegram_player_required" }, 403);
    return await handler(session.user.id);
  } catch {
    return json({ error: "temporarily_unavailable" }, 503);
  }
}

export function GET() {
  return withPlayer(async (userId) => json(await getOfficePlay(userId)));
}

export function POST(request: Request) {
  const source = request.headers.get("sec-fetch-site");
  if (source && source !== "same-origin" && source !== "none") return json({ error: "invalid_request" }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return json({ error: "invalid_request" }, 415);
  return withPlayer(async (userId) => {
    const declaredSize = Number(request.headers.get("content-length") ?? 0);
    if (declaredSize > 2048) return json({ error: "invalid_request" }, 413);
    const raw = await request.text();
    if (raw.length > 2048) return json({ error: "invalid_request" }, 413);
    let data: { action?: unknown; name?: unknown; sector?: unknown; objective?: unknown };
    try {
      data = JSON.parse(raw);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    } catch {
      return json({ error: "invalid_request" }, 400);
    }

    if (data.action === "create_company") {
      const name = typeof data.name === "string" ? data.name.trim().replace(/ +/g, " ") : "";
      if (!new RegExp(String.raw`^[\p{L}\p{N}][\p{L}\p{N} .,'’_-]{1,47}$`, "u").test(name)
        || typeof data.sector !== "string" || !Object.hasOwn(SECTORS, data.sector))
        return json({ error: "invalid_company" }, 400);
      await createGameCompany(userId, name, data.sector as Sector);
      return json(await getOfficePlay(userId));
    }

    if (data.action === "complete_starter") {
      if (typeof data.objective !== "string" || !Object.hasOwn(OBJECTIVES, data.objective))
        return json({ error: "invalid_objective" }, 400);
      const result = await claimStarterMission(userId, data.objective as Objective);
      if (result === "company_required") return json({ error: result }, 409);
      return json({ ...await getOfficePlay(userId), awarded: result === "awarded" });
    }
    return json({ error: "invalid_request" }, 400);
  });
}
