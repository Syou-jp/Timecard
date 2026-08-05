import { PrismaClient } from "@/generated/prisma";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database } from "@cloudflare/workers-types";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; d1Prisma?: PrismaClient };

function createPrisma(): PrismaClient {
  // Cloudflare requests expose the D1 binding through OpenNext's request context.
  // Local development continues to use the SQLite DATABASE_URL client.
  try {
    const context = getCloudflareContext();
    const db = (context.env as { DB?: D1Database; timecard_db?: D1Database }).DB ??
      (context.env as { timecard_db?: D1Database }).timecard_db;
    if (db) {
      return globalForPrisma.d1Prisma ?? (globalForPrisma.d1Prisma = new PrismaClient({ adapter: new PrismaD1(db) }));
    }
  } catch {
    // Outside a Worker request there is no Cloudflare context.
  }
  return globalForPrisma.prisma ?? (globalForPrisma.prisma = new PrismaClient());
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    return Reflect.get(createPrisma() as object, property);
  },
});
