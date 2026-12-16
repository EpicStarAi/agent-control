import type { NextRequest } from "next/server";
import { BUSINESS_TYPES } from "@/lib/officeGame";
import { completeOfficeMission, getOfficeState, updateOfficeProfile } from "@/lib/officeStore";
import { json, officeToken, readOfficeJson } from "@/lib/officeHttp";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const token = officeToken(req);
  if (!token) return json({ ok: false, reason: "not_authenticated" }, 401);
  try {
    const state = await getOfficeState(token);
    return state ? json({ ok: true, state }) : json({ ok: false, reason: "not_authenticated" }, 401);
  } catch { return json({ ok: false, reason: "office_unavailable" }, 503); }
}
export async function PATCH(req: NextRequest) {
  const token = officeToken(req);
  if (!token) return json({ ok: false, reason: "not_authenticated" }, 401);
  const body = await readOfficeJson(req);
  if (!body || typeof body.alias !== "string" || typeof body.companyName !== "string" ||
      typeof body.businessType !== "string" || typeof body.publicRank !== "boolean") return json({ ok: false, reason: "invalid_profile" }, 400);
  const alias = body.alias.trim(), companyName = body.companyName.trim(), businessType = body.businessType;
  if (!/^[a-zA-Z0-9А-Яа-яЁёІіЇїЄєҐґ _.-]{2,32}$/.test(alias) || companyName.length < 2 || companyName.length > 80 ||
      /[\u0000-\u001f\u007f]/.test(companyName) || !BUSINESS_TYPES.some(([id]) => id === businessType)) {
    return json({ ok: false, reason: "invalid_profile" }, 400);
  }
  try {
    const state = await updateOfficeProfile(token, { alias, companyName, businessType, publicRank: body.publicRank });
    return state ? json({ ok: true, state }) : json({ ok: false, reason: "not_authenticated" }, 401);
  } catch { return json({ ok: false, reason: "office_unavailable" }, 503); }
}
export async function POST(req: NextRequest) {
  const token = officeToken(req);
  if (!token) return json({ ok: false, reason: "not_authenticated" }, 401);
  const body = await readOfficeJson(req);
  if (!body || typeof body.missionId !== "string" || typeof body.choice !== "string" ||
      body.missionId.length > 64 || body.choice.length > 64) return json({ ok: false, reason: "invalid_request" }, 400);
  try {
    const result = await completeOfficeMission(token, body.missionId, body.choice);
    if (!result) return json({ ok: false, reason: "not_authenticated" }, 401);
    return json(result, result.ok ? 200 : 409);
  } catch { return json({ ok: false, reason: "office_unavailable" }, 503); }
}
