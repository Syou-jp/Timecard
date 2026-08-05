"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  PUNCH_STATUS_LABEL_JA,
  PUNCH_TYPE_LABEL_JA,
  PunchStatus,
  PunchType,
  storeColor,
} from "@/lib/punch-types";

type TodayRecord = {
  id: string;
  type: PunchType;
  timestamp: string;
  store: { name: string } | null;
};

type StatusResponse = {
  status: PunchStatus;
  allowedTypes: PunchType[];
  todayRecords: TodayRecord[];
  currentStoreName: string | null;
  locationUpdatedAt: string | null;
  employeeName: string | null;
};

type BoardEntry = {
  employeeId: string;
  name: string;
  status: PunchStatus;
  currentStore: string | null;
};

type StatusResult =
  | { unauthorized: true; data: null }
  | { unauthorized: false; data: StatusResponse | null };

async function fetchStatus(): Promise<StatusResult> {
  const res = await fetch("/api/punch");
  if (res.status === 401) return { unauthorized: true, data: null };
  if (!res.ok) return { unauthorized: false, data: null };
  return { unauthorized: false, data: await res.json() };
}

async function fetchBoard(): Promise<BoardEntry[] | null> {
  const res = await fetch("/api/board");
  if (!res.ok) return null;
  return (await res.json()).board;
}

const MAIN_BUTTONS: PunchType[] = ["CLOCK_IN", "CLOCK_OUT", "BREAK_START", "BREAK_END"];
const SIDE_BUTTONS: PunchType[] = ["OUT_START", "OUT_END"];

const STATUS_COLOR: Record<PunchStatus, string> = {
  NOT_CLOCKED_IN: "bg-gray-100 text-gray-500",
  WORKING: "bg-blue-100 text-blue-700",
  ON_BREAK: "bg-amber-100 text-amber-700",
  OUT: "bg-purple-100 text-purple-700",
  CLOCKED_OUT: "bg-gray-200 text-gray-600",
};

function getLocation(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
}

export default function PunchPage() {
  const router = useRouter();
  const [now, setNow] = useState(new Date());
  const [data, setData] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingType, setPendingType] = useState<PunchType | null>(null);
  const [showGpsPrompt, setShowGpsPrompt] = useState(false);
  const [message, setMessage] = useState("");
  const [board, setBoard] = useState<BoardEntry[] | null>(null);
  const [showNotClockedIn, setShowNotClockedIn] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClickOutside(e: Event) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [menuOpen]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const loadStatus = useCallback(async () => {
    const result = await fetchStatus();
    if (result.unauthorized) {
      router.push("/login");
      return;
    }
    if (result.data) setData(result.data);
  }, [router]);

  useEffect(() => {
    let active = true;
    fetchStatus().then((result) => {
      if (!active) return;
      if (result.unauthorized) {
        router.push("/login");
        return;
      }
      if (result.data) setData(result.data);
    });
    return () => {
      active = false;
    };
  }, [router]);

  const loadBoard = useCallback(async () => {
    const nextBoard = await fetchBoard();
    if (nextBoard) setBoard(nextBoard);
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetchBoard().then((nextBoard) => {
        if (active && nextBoard) setBoard(nextBoard);
      });
    };
    refresh();
    const t = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  async function doPunch(type: PunchType, skipGps: boolean) {
    setLoading(true);
    setMessage("");
    try {
      let latitude: number | null = null;
      let longitude: number | null = null;

      if (!skipGps) {
        const pos = await getLocation();
        if (!pos) {
          setPendingType(type);
          setShowGpsPrompt(true);
          setLoading(false);
          return;
        }
        latitude = pos.coords.latitude;
        longitude = pos.coords.longitude;
      }

      const res = await fetch("/api/punch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, latitude, longitude }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error ?? "打刻に失敗しました");
        return;
      }
      setMessage(`${PUNCH_TYPE_LABEL_JA[type]} を記録しました`);
      setShowGpsPrompt(false);
      setPendingType(null);
      await loadStatus();
    } finally {
      setLoading(false);
    }
  }

  async function updateCurrentLocation() {
    setLocating(true);
    setLocationMessage("");
    try {
      const pos = await getLocation();
      if (!pos) {
        setLocationMessage("位置情報を取得できませんでした");
        return;
      }
      const res = await fetch("/api/punch/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLocationMessage(json.error ?? "現在地の更新に失敗しました");
        return;
      }
      setLocationMessage(`現在地を更新しました（${json.currentStoreName ?? "不明"}）`);
      await loadStatus();
      await loadBoard();
    } finally {
      setLocating(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const dateStr = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(now);
  const timeStr = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center gap-4 px-4 py-6">
      {data?.employeeName && (
        <p className="text-xl font-semibold">{data.employeeName} さん</p>
      )}

      <div ref={menuRef} className="fixed bottom-6 right-6 z-20">
        {menuOpen && (
          <div className="absolute bottom-14 right-0 flex w-36 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white text-sm shadow-lg">
            <a href="/history" className="px-4 py-2 hover:bg-gray-50">
              打刻履歴
            </a>
            <button onClick={handleLogout} className="px-4 py-2 text-left hover:bg-gray-50">
              ログアウト
            </button>
          </div>
        )}
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="メニュー"
          className="flex h-12 w-12 flex-col items-center justify-center gap-1 rounded-full border border-gray-200 bg-white shadow-lg"
        >
          <span className="h-0.5 w-5 bg-gray-600" />
          <span className="h-0.5 w-5 bg-gray-600" />
          <span className="h-0.5 w-5 bg-gray-600" />
        </button>
      </div>

      <p className="text-lg text-gray-600" suppressHydrationWarning>
        {dateStr}
      </p>
      <p className="text-5xl font-bold tabular-nums" suppressHydrationWarning>
        {timeStr}
      </p>

      {data && data.status !== "NOT_CLOCKED_IN" && (
        <p className="rounded-full bg-blue-50 px-4 py-1 text-blue-700">
          現在の状態：{PUNCH_STATUS_LABEL_JA[data.status]}
        </p>
      )}

      <div className="flex items-center gap-2 text-sm text-gray-500">
        <span>
          現在地：
          {data?.currentStoreName ? (
            <span
              className="font-semibold"
              style={{ color: storeColor(data.currentStoreName) }}
            >
              {data.currentStoreName}
            </span>
          ) : (
            "不明"
          )}
        </span>
        <button
          onClick={updateCurrentLocation}
          disabled={locating}
          className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-600 disabled:opacity-50"
        >
          {locating ? "更新中..." : "現在地を更新"}
        </button>
      </div>
      {locationMessage && <p className="text-xs text-gray-500">{locationMessage}</p>}

      <div className="flex gap-2">
        <div className="grid grid-cols-2 gap-2">
          {MAIN_BUTTONS.map((type) => {
            const enabled = data?.allowedTypes.includes(type) ?? false;
            return (
              <button
                key={type}
                disabled={!enabled || loading}
                onClick={() => doPunch(type, false)}
                className={`h-[4.5rem] w-[4.5rem] rounded-lg text-sm font-semibold shadow ${
                  enabled
                    ? "bg-blue-600 text-white active:bg-blue-700"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                {PUNCH_TYPE_LABEL_JA[type]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          {SIDE_BUTTONS.map((type) => {
            const enabled = data?.allowedTypes.includes(type) ?? false;
            return (
              <button
                key={type}
                disabled={!enabled || loading}
                onClick={() => doPunch(type, false)}
                className={`h-[4.5rem] w-[4.5rem] rounded-lg text-sm font-semibold shadow ${
                  enabled
                    ? "bg-blue-600 text-white active:bg-blue-700"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                {PUNCH_TYPE_LABEL_JA[type]}
              </button>
            );
          })}
        </div>
      </div>

      {message && <p className="text-center text-sm text-gray-700">{message}</p>}

      {data && data.todayRecords.length > 0 && (
        <ul className="flex w-full flex-col gap-1 text-sm">
          {data.todayRecords.map((r) => (
            <li
              key={r.id}
              className="grid grid-cols-[5em_1fr_5em] items-center gap-2 border-b border-gray-100 py-1"
            >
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
      )}

      <div className="w-full">
        <ul className="flex flex-col gap-1">
          {board
            ?.filter((e) => e.status !== "NOT_CLOCKED_IN")
            .map((entry) => (
              <li
                key={entry.employeeId}
                className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-sm"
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
                  <span className={`rounded-full px-3 py-1 ${STATUS_COLOR[entry.status]}`}>
                    {PUNCH_STATUS_LABEL_JA[entry.status]}
                  </span>
                </span>
              </li>
            ))}
        </ul>

        {(() => {
          const notClockedIn = board?.filter((e) => e.status === "NOT_CLOCKED_IN") ?? [];
          if (notClockedIn.length === 0) return null;
          return (
            <div className="mt-3">
              <button
                onClick={() => setShowNotClockedIn((v) => !v)}
                className="flex w-full items-center justify-center gap-1 py-1 text-sm text-gray-400"
              >
                未出勤（{notClockedIn.length}） {showNotClockedIn ? "▲" : "▼"}
              </button>
              {showNotClockedIn && (
                <ul className="flex flex-col gap-1">
                  {notClockedIn.map((entry) => (
                    <li
                      key={entry.employeeId}
                      className="rounded-lg border border-gray-100 px-3 py-2 text-sm text-gray-400"
                    >
                      {entry.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })()}
      </div>

      {showGpsPrompt && pendingType && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 px-6">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <p className="mb-4 text-center text-gray-800">
              位置情報の取得に失敗しました。打刻場所を記録するために位置情報の許可が必要です。
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => doPunch(pendingType, false)}
                className="rounded-lg bg-blue-600 py-3 font-semibold text-white"
              >
                再許可して打刻する
              </button>
              <button
                onClick={() => doPunch(pendingType, true)}
                className="rounded-lg bg-gray-200 py-3 font-semibold text-gray-800"
              >
                スキップして打刻する
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
