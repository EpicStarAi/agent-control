import { NextRequest, NextResponse } from "next/server";
import { OFFICE_COOKIE, OFFICE_SESSION_SECONDS } from "./officeStore";

export const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "cache-control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" }
});
export const officeToken = (req: NextRequest) => req.cookies.get(OFFICE_COOKIE)?.value || "";
export function setOfficeCookie(response: NextResponse, token: string, maxAge = OFFICE_SESSION_SECONDS) {
  response.cookies.set(OFFICE_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/office", maxAge });
  return response;
}
export async function readOfficeJson(req: NextRequest): Promise<Record<string, unknown> | null> {
  if (req.headers.get("sec-fetch-site") === "cross-site" ||
      !/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type") || "")) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const maxBytes = 32768;
  let size = 0;
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > maxBytes) { await reader.cancel(); return null; }
      text += decoder.decode(next.value, { stream: true });
    }
    text += decoder.decode();
    const body = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch { return null; } finally { reader.releaseLock(); }
}
