import { officeLeaderboard } from "@/lib/officeStore";
import { json } from "@/lib/officeHttp";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try { return json({ ok: true, players: await officeLeaderboard() }); }
  catch { return json({ ok: false, reason: "office_unavailable" }, 503); }
}
