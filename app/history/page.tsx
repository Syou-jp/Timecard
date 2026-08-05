"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PUNCH_TYPE_LABEL_JA, PunchType, storeColor } from "@/lib/punch-types";
import { jstDateString } from "@/lib/date";

type Record = {
  id: string;
  type: PunchType;
  timestamp: string;
  store: { name: string } | null;
};

type HistoryResult =
  | { unauthorized: true; records: null }
  | { unauthorized: false; records: Record[] | null };

async function fetchHistory(start: string, end: string): Promise<HistoryResult> {
  const params = new URLSearchParams({ start, end });
  const res = await fetch(`/api/punch/history?${params}`);
  if (res.status === 401) return { unauthorized: true, records: null };
  if (!res.ok) return { unauthorized: false, records: null };
  return { unauthorized: false, records: (await res.json()).records };
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return jstDateString(d);
}

export default function HistoryPage() {
  const router = useRouter();
  const [start, setStart] = useState(daysAgo(7));
  const [end, setEnd] = useState(jstDateString());
  const [records, setRecords] = useState<Record[] | null>(null);

  useEffect(() => {
    let active = true;
    fetchHistory(start, end).then((result) => {
      if (!active) return;
      if (result.unauthorized) {
        router.push("/login");
        return;
      }
      if (result.records) setRecords(result.records);
    });
    return () => {
      active = false;
    };
  }, [router, start, end]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">打刻履歴</h1>
        <a href="/punch" className="text-sm text-blue-600 underline">
          打刻へ戻る
        </a>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <input
          type="date"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1"
        />
        <span>〜</span>
        <input
          type="date"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className="rounded border border-gray-300 px-2 py-1"
        />
      </div>

      <ul className="flex flex-col gap-1 text-sm">
        {records?.length === 0 && <li className="text-gray-400">記録がありません</li>}
        {records?.map((r) => (
          <li
            key={r.id}
            className="grid grid-cols-[3.5em_5em_4em_1fr] items-center gap-2 border-b border-gray-100 py-2"
          >
            <span className="text-gray-500">
              {new Intl.DateTimeFormat("ja-JP", {
                timeZone: "Asia/Tokyo",
                month: "2-digit",
                day: "2-digit",
              }).format(new Date(r.timestamp))}
            </span>
            <span>{PUNCH_TYPE_LABEL_JA[r.type]}</span>
            <span
              className="text-center font-medium"
              style={{ color: storeColor(r.store?.name) }}
            >
              {r.store?.name ?? "不明"}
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
    </main>
  );
}
