import crypto from "node:crypto";

export const TELEGRAM_AUTH_MAX_AGE = 300;
export type TelegramWebAppUser = { id: number; first_name?: string; last_name?: string; username?: string };
export type VerifiedTelegramInitData = { user: TelegramWebAppUser; authDate: number; proof: string };

export function verifyTelegramInitData(
  initData: string, botToken: string,
  nowSeconds = Math.floor(Date.now() / 1000), maxAgeSeconds = TELEGRAM_AUTH_MAX_AGE
): VerifiedTelegramInitData | null {
  if (!initData || !botToken || initData.length > 16384) return null;
  const params = new URLSearchParams(initData);
  const seen = new Set<string>();
  let invalid = false;
  const pairs: Array<[string, string]> = [];
  params.forEach((value, key) => {
    if (seen.has(key) || !/^[a-z_][a-z_0-9]*$/.test(key) || /[\r\n]/.test(value)) invalid = true;
    seen.add(key);
    if (key !== "hash") pairs.push([key, value]);
  });
  if (invalid) return null;
  const receivedHash = params.get("hash");
  const authDateRaw = params.get("auth_date");
  const userRaw = params.get("user");
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash) || !authDateRaw || !/^\d+$/.test(authDateRaw) || !userRaw) return null;
  const authDate = Number(authDateRaw);
  if (!Number.isSafeInteger(authDate) || authDate > nowSeconds + 30 || nowSeconds - authDate > maxAgeSeconds) return null;
  const dataCheckString = pairs.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => key + "=" + value).join("\n");
  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculated = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest();
  if (!crypto.timingSafeEqual(Buffer.from(receivedHash, "hex"), calculated)) return null;
  try {
    const user = JSON.parse(userRaw) as TelegramWebAppUser;
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) return null;
    if ([user.first_name, user.last_name, user.username].some(v => v !== undefined && (typeof v !== "string" || v.length > 256))) return null;
    return { user, authDate, proof: crypto.createHash("sha256").update(calculated).digest("hex") };
  } catch { return null; }
}

export function telegramDisplayName(user: TelegramWebAppUser): string {
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return (name || (user.username ? "@" + user.username : "Игрок")).slice(0, 80);
}
