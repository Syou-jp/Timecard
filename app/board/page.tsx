"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  PUNCH_STATUS_LABEL_JA,
  PUNCH_TYPE_LABEL_JA,
  PunchStatus,
  PunchType,
  storeColor,
} from "@/lib/punch-types";

type BoardEntry = {
  employeeId: string;
  name: string;
  status: PunchStatus;
  currentStore: string | null;
  todayRecords: { id: string; type: PunchType; timestamp: string; storeName: string }[];
};

type BoardResult =
  | { unauthorized: true; board: null }
  | { unauthorized: false; board: BoardEntry[] | null };

async function fetchBoard(): Promise<BoardResult> {
  const res = await fetch("/api/board");
  if (res.status === 401) return { unauthorized: true, board: null };
  if (!res.ok) return { unauthorized: false, board: null };
  return { unauthorized: false, board: (await res.json()).board };
}

const STATUS_COLOR: Record<PunchStatus, string> = {
  NOT_CLOCKED_IN: "bg-gray-100 text-gray-500",
  WORKING: "bg-blue-100 text-blue-700",
  ON_BREAK: "bg-amber-100 text-amber-700",
  OUT: "bg-purple-100 text-purple-700",
  CLOCKED_OUT: "bg-gray-200 text-gray-600",
};

export default function BoardPage() {
  const router = useRouter();
  const [board, setBoard] = useState<BoardEntry[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showNotClockedIn, setShowNotClockedIn] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetchBoard().then((result) => {
        if (!active) return;
        if (result.unauthorized) {
          router.push("/login");
          return;
        }
        if (result.board) setBoard(result.board);
      });
    };
    refresh();
    const t = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [router]);

  const active = board?.filter((e) => e.status !== "NOT_CLOCKED_IN") ?? [];
  const notClockedIn = board?.filter((e) => e.status === "NOT_CLOCKED_IN") ?? [];

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">状況ボード（森・櫻）</h1>
        <a href="/punch" className="text-sm text-blue-600 underline">
          打刻へ戻る
        </a>
      </div>

      <ul className="flex flex-col gap-2">
        {active.map((entry) => (
          <li key={entry.employeeId} className="rounded-xl border border-gray-200 p-3">
            <button
              className="flex w-full items-center justify-between text-left"
              onClick={() =>
                setExpanded(expanded === entry.employeeId ? null : entry.employeeId)
              }
            >
              <span className="font-medium">{entry.name}</span>
              <span className="flex items-center gap-2">
                {entry.currentStore && (
                  <span
                    className="text-xs font-semibold"
                    style={{ color: storeColor(entry.currentStore) }}
                  >
                    {entry.currentStore}
                  </span>
                )}
                <span className={`rounded-full px-3 py-1 text-sm ${STATUS_COLOR[entry.status]}`}>
                  {PUNCH_STATUS_LABEL_JA[entry.status]}
                </span>
              </span>
            </button>

            {expanded === entry.employeeId && (
              <ul className="mt-3 flex flex-col gap-1 border-t border-gray-100 pt-2 text-sm">
                {entry.todayRecords.length === 0 && (
                  <li className="text-gray-400">本日の打刻はまだありません</li>
                )}
                {entry.todayRecords.map((r) => (
                  <li key={r.id} className="grid grid-cols-[5em_4em_1fr] items-center gap-2">
                    <span>{PUNCH_TYPE_LABEL_JA[r.type]}</span>
                    <span
                      className="text-center font-medium"
                      style={{ color: storeColor(r.storeName) }}
                    >
                      {r.storeName}
                    </span>
                    <span className="tabular-nums text-right">
                      {new Intl.DateTimeFormat("ja-JP", {
                        timeZone: "Asia/Tokyo",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                      }).format(new Date(r.timestamp))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {notClockedIn.length > 0 && (
        <div>
          <button
            onClick={() => setShowNotClockedIn((v) => !v)}
            className="flex w-full items-center justify-center gap-1 py-1 text-sm text-gray-400"
          >
            他 {notClockedIn.length} 人 {showNotClockedIn ? "▲" : "▼"}
          </button>
          {showNotClockedIn && (
            <ul className="flex flex-col gap-2">
              {notClockedIn.map((entry) => (
                <li
                  key={entry.employeeId}
                  className="rounded-xl border border-gray-100 p-3 text-sm text-gray-400"
                >
                  {entry.name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
