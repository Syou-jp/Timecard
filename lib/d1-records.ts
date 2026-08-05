import type { D1Database } from "@cloudflare/workers-types";
import { sqliteDateToIso } from "@/lib/d1-utils";

type RecordFilters = {
  employeeId?: string | null;
  storeId?: string | null;
  start?: Date | null;
  end?: Date | null;
};

type RecordJoinRow = {
  id: string;
  employeeId: string;
  type: string;
  timestamp: string;
  latitude: number | null;
  longitude: number | null;
  storeId: string | null;
  createdAt: string;
  employee_id: string;
  employee_phone: string;
  employee_name: string;
  employee_isActive: number;
  employee_createdAt: string;
  employee_updatedAt: string;
  store_id: string | null;
  store_name: string | null;
  store_latitude: number | null;
  store_longitude: number | null;
  store_createdAt: string | null;
  store_updatedAt: string | null;
};

function serializeRecord(row: RecordJoinRow) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    type: row.type,
    timestamp: sqliteDateToIso(row.timestamp),
    latitude: row.latitude,
    longitude: row.longitude,
    storeId: row.storeId,
    createdAt: sqliteDateToIso(row.createdAt),
    employee: {
      id: row.employee_id,
      phone: row.employee_phone,
      name: row.employee_name,
      isActive: Boolean(row.employee_isActive),
      createdAt: sqliteDateToIso(row.employee_createdAt),
      updatedAt: sqliteDateToIso(row.employee_updatedAt),
    },
    store: row.store_id ? {
      id: row.store_id,
      name: row.store_name,
      latitude: row.store_latitude,
      longitude: row.store_longitude,
      createdAt: sqliteDateToIso(row.store_createdAt),
      updatedAt: sqliteDateToIso(row.store_updatedAt),
    } : null,
  };
}

export async function listPunchRecords(
  db: D1Database,
  filters: RecordFilters,
  order: "asc" | "desc" = "desc",
  limit?: number,
) {
  const clauses: string[] = [];
  const values: unknown[] = [];
  if (filters.employeeId) {
    clauses.push(`p."employeeId" = ?${values.length + 1}`);
    values.push(filters.employeeId);
  }
  if (filters.storeId) {
    clauses.push(`p."storeId" = ?${values.length + 1}`);
    values.push(filters.storeId);
  }
  if (filters.start) {
    clauses.push(`datetime(p."timestamp") >= datetime(?${values.length + 1})`);
    values.push(filters.start.toISOString());
  }
  if (filters.end) {
    clauses.push(`datetime(p."timestamp") <= datetime(?${values.length + 1})`);
    values.push(filters.end.toISOString());
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const limitSql = limit ? `LIMIT ${Math.max(1, Math.floor(limit))}` : "";
  const sql = `
    SELECT p.*,
      e.id AS employee_id, e.phone AS employee_phone, e.name AS employee_name,
      e.isActive AS employee_isActive, e.createdAt AS employee_createdAt,
      e.updatedAt AS employee_updatedAt,
      s.id AS store_id, s.name AS store_name, s.latitude AS store_latitude,
      s.longitude AS store_longitude, s.createdAt AS store_createdAt,
      s.updatedAt AS store_updatedAt
    FROM "PunchRecord" p
    JOIN "Employee" e ON e.id = p.employeeId
    LEFT JOIN "Store" s ON s.id = p.storeId
    ${where}
    ORDER BY datetime(p.timestamp) ${order.toUpperCase()}
    ${limitSql}`;
  const result = await db.prepare(sql).bind(...values).all<RecordJoinRow>();
  return result.results.map(serializeRecord);
}

export async function findPunchRecord(db: D1Database, id: string) {
  const records = await listPunchRecordsByIds(db, [id]);
  return records[0] ?? null;
}

async function listPunchRecordsByIds(db: D1Database, ids: string[]) {
  if (ids.length === 0) return [];
  const placeholders = ids.map((_, index) => `?${index + 1}`).join(",");
  const result = await db.prepare(`
    SELECT p.*,
      e.id AS employee_id, e.phone AS employee_phone, e.name AS employee_name,
      e.isActive AS employee_isActive, e.createdAt AS employee_createdAt,
      e.updatedAt AS employee_updatedAt,
      s.id AS store_id, s.name AS store_name, s.latitude AS store_latitude,
      s.longitude AS store_longitude, s.createdAt AS store_createdAt,
      s.updatedAt AS store_updatedAt
    FROM "PunchRecord" p
    JOIN "Employee" e ON e.id = p.employeeId
    LEFT JOIN "Store" s ON s.id = p.storeId
    WHERE p.id IN (${placeholders})
    ORDER BY datetime(p.timestamp) DESC`).bind(...ids).all<RecordJoinRow>();
  return result.results.map(serializeRecord);
}
