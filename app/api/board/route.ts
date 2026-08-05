import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/guard";
import { deriveStatus, isPunchType } from "@/lib/punch-types";
import { jstDayRange } from "@/lib/date";

export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return auth.response;

  const employees = await prisma.employee.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    include: { currentStore: true },
  });

  const { start, end } = jstDayRange();

  const board = await Promise.all(
    employees.map(async (employee) => {
      const lastRecord = await prisma.punchRecord.findFirst({
        where: { employeeId: employee.id },
        orderBy: { timestamp: "desc" },
      });
      const status = deriveStatus(
        lastRecord && isPunchType(lastRecord.type) ? lastRecord.type : null
      );
      const todayRecords = await prisma.punchRecord.findMany({
        where: { employeeId: employee.id, timestamp: { gte: start, lte: end } },
        orderBy: { timestamp: "asc" },
        include: { store: true },
      });

      return {
        employeeId: employee.id,
        name: employee.name,
        status,
        // 打刻位置ではなく「現在地」（打刻または位置更新ボタンで更新）を表示
        currentStore: employee.currentStore?.name ?? null,
        locationUpdatedAt: employee.locationUpdatedAt,
        todayRecords: todayRecords.map((r) => ({
          id: r.id,
          type: r.type,
          timestamp: r.timestamp,
          storeName: r.store?.name ?? "不明",
        })),
      };
    })
  );

  return NextResponse.json({ board });
}
