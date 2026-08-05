import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database } from "@cloudflare/workers-types";

export function getD1(): D1Database {
  const context = getCloudflareContext();
  const env = context.env as { timecard_db?: D1Database; DB?: D1Database };
  const db = env.timecard_db ?? env.DB;
  if (!db) throw new Error("Cloudflare D1 binding is not configured");
  return db;
}
