import { NextResponse } from "next/server";
import { requireSession } from "@/lib/guard";
import { deriveStatus, isPunchType } from "@/lib/punch-types";
import { jstDayRange } from "@/lib/date";
import { getD1 } from "@/lib/d1";
import { listPunchRecords } from "@/lib/d1-records";
import { sqliteDateToIso } from "@/lib/d1-utils";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const db = getD1();
  const employeeResult = await db.prepare(`
    SELECT e.id, e.name, e.locationUpdatedAt, s.name AS currentStoreName,
      (SELECT p.type FROM "PunchRecord" p WHERE p.employeeId = e.id
       ORDER BY datetime(p.timestamp) DESC LIMIT 1) AS lastType
    FROM "Employee" e LEFT JOIN "Store" s ON s.id = e.currentStoreId
    WHERE e.isActive = 1 ORDER BY e.name ASC`).all<{
      id: string; name: string; locationUpdatedAt: string | null;
      currentStoreName: string | null; lastType: string | null;
    }>();
  const employees = employeeResult.results;

  const { start, end } = jstDayRange();

  const todayRecords = await listPunchRecords(db, { start, end }, "asc");
  const board = employees.map((employee) => {
      const status = deriveStatus(
        employee.lastType && isPunchType(employee.lastType) ? employee.lastType : null
      );
      const employeeRecords = todayRecords.filter((record) => record.employeeId === employee.id);

      return {
        employeeId: employee.id,
        name: employee.name,
        status,
        // 打刻位置ではなく「現在地」（打刻または位置更新ボタンで更新）を表示
        currentStore: employee.currentStoreName ?? null,
        locationUpdatedAt: sqliteDateToIso(employee.locationUpdatedAt),
        todayRecords: employeeRecords.map((r) => ({
          id: r.id,
          type: r.type,
          timestamp: r.timestamp,
          storeName: r.store?.name ?? "不明",
        })),
      };
    });

  return NextResponse.json({ board });
}
