import type { D1Database } from "@cloudflare/workers-types";

const WINDOW_MS = 15 * 60 * 1000;

async function keyFor(scope: string, value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${scope}:${value.toLowerCase()}`)
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function increment(db: D1Database, key: string, limit: number) {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  const row = await db.prepare(`
    INSERT INTO "LoginAttempt" ("key", "attempts", "windowStart") VALUES (?1, 1, ?2)
    ON CONFLICT("key") DO UPDATE SET
      "attempts" = CASE WHEN "windowStart" < ?3 THEN 1 ELSE "attempts" + 1 END,
      "windowStart" = CASE WHEN "windowStart" < ?3 THEN ?2 ELSE "windowStart" END
    RETURNING "attempts"
  `).bind(key, now, cutoff).first<{ attempts: number }>();
  return (row?.attempts ?? limit + 1) <= limit;
}

export async function checkLoginRateLimit(
  db: D1Database,
  account: string,
  ip: string,
  accountLimit: number
) {
  const accountKey = await keyFor("account", account);
  const ipKey = await keyFor("ip", ip || "unknown");
  const [accountAllowed, ipAllowed] = await Promise.all([
    increment(db, accountKey, accountLimit),
    increment(db, ipKey, 30),
  ]);
  return { allowed: accountAllowed && ipAllowed, keys: [accountKey, ipKey] };
}

export async function clearLoginRateLimit(db: D1Database, keys: string[]) {
  await db.prepare('DELETE FROM "LoginAttempt" WHERE "key" IN (?1, ?2)').bind(keys[0], keys[1]).run();
}
