"use client";

import { useCallback, useEffect, useState } from "react";
import { PUNCH_TYPE_LABEL_JA, PUNCH_TYPES, PunchType } from "@/lib/punch-types";
import { jstDateString } from "@/lib/date";

type Employee = { id: string; name: string; phone: string; isActive: boolean };
type Store = { id: string; name: string; latitude: number; longitude: number };
type PunchRecord = {
  id: string;
  type: PunchType;
  timestamp: string;
  employee: { id: string; name: string };
  store: { id: string; name: string } | null;
};

async function fetchRecordFilters(): Promise<{
  employees: Employee[] | null;
  stores: Store[] | null;
}> {
  const [empRes, storeRes] = await Promise.all([
    fetch("/api/admin/employees"),
    fetch("/api/admin/stores"),
  ]);
  return {
    employees: empRes.ok ? (await empRes.json()).employees : null,
    stores: storeRes.ok ? (await storeRes.json()).stores : null,
  };
}

async function fetchRecords(params: URLSearchParams): Promise<PunchRecord[] | null> {
  const res = await fetch(`/api/admin/records?${params}`);
  if (!res.ok) return null;
  return (await res.json()).records;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return jstDateString(d);
}

function toLocalInputValue(iso: string) {
  const d = new Date(iso);
  const jst = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(d)
    .replace(" ", "T");
  return jst;
}

export default function AdminRecordsPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [records, setRecords] = useState<PunchRecord[]>([]);
  const [start, setStart] = useState(daysAgo(7));
  const [end, setEnd] = useState(jstDateString());
  const [employeeId, setEmployeeId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<PunchType>("CLOCK_IN");
  const [editTimestamp, setEditTimestamp] = useState("");
  const [editStoreId, setEditStoreId] = useState("");

  const [newEmployeeId, setNewEmployeeId] = useState("");
  const [newType, setNewType] = useState<PunchType>("CLOCK_IN");
  const [newTimestamp, setNewTimestamp] = useState("");
  const [newStoreId, setNewStoreId] = useState("");
  const [message, setMessage] = useState("");

  const loadRecords = useCallback(async () => {
    const params = new URLSearchParams({ start, end });
    if (employeeId) params.set("employeeId", employeeId);
    if (storeId) params.set("storeId", storeId);
    const nextRecords = await fetchRecords(params);
    if (nextRecords) setRecords(nextRecords);
  }, [start, end, employeeId, storeId]);

  useEffect(() => {
    let active = true;
    fetchRecordFilters().then((result) => {
      if (!active) return;
      if (result.employees) setEmployees(result.employees);
      if (result.stores) setStores(result.stores);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ start, end });
    if (employeeId) params.set("employeeId", employeeId);
    if (storeId) params.set("storeId", storeId);
    fetchRecords(params).then((nextRecords) => {
      if (active && nextRecords) setRecords(nextRecords);
    });
    return () => {
      active = false;
    };
  }, [start, end, employeeId, storeId]);

  function startEdit(r: PunchRecord) {
    setEditingId(r.id);
    setEditType(r.type);
    setEditTimestamp(toLocalInputValue(r.timestamp));
    setEditStoreId(r.store?.id ?? "");
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/records/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: editType,
        timestamp: `${editTimestamp}:00+09:00`,
        storeId: editStoreId || null,
      }),
    });
    if (res.ok) {
      setMessage("更新しました（修正履歴を記録しました）");
      setEditingId(null);
      await loadRecords();
    } else {
      setMessage("更新に失敗しました");
    }
  }

  async function createRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmployeeId || !newTimestamp) return;
    const res = await fetch("/api/admin/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: newEmployeeId,
        type: newType,
        timestamp: `${newTimestamp}:00+09:00`,
        storeId: newStoreId || null,
      }),
    });
    if (res.ok) {
      setMessage("補登しました");
      setNewTimestamp("");
      await loadRecords();
    } else {
      setMessage("補登に失敗しました");
    }
  }

  const exportUrl = (() => {
    const params = new URLSearchParams({ start, end });
    if (employeeId) params.set("employeeId", employeeId);
    if (storeId) params.set("storeId", storeId);
    return `/api/admin/records/export?${params}`;
  })();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">打刻記録</h1>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="rounded border border-gray-300 px-2 py-1" />
        <span>〜</span>
        <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="rounded border border-gray-300 px-2 py-1" />
        <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="rounded border border-gray-300 px-2 py-1">
          <option value="">全従業員</option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>{e.name}</option>
          ))}
        </select>
        <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className="rounded border border-gray-300 px-2 py-1">
          <option value="">全店舗</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <a href={exportUrl} className="rounded bg-green-600 px-3 py-1 text-white">CSVエクスポート</a>
      </div>

      {message && <p className="text-sm text-blue-700">{message}</p>}

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="py-1">従業員</th>
            <th>種別</th>
            <th>日時</th>
            <th>店舗</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id} className="border-b border-gray-100">
              {editingId === r.id ? (
                <>
                  <td className="py-1">{r.employee.name}</td>
                  <td>
                    <select value={editType} onChange={(e) => setEditType(e.target.value as PunchType)} className="rounded border border-gray-300">
                      {PUNCH_TYPES.map((t) => (
                        <option key={t} value={t}>{PUNCH_TYPE_LABEL_JA[t]}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="datetime-local"
                      value={editTimestamp}
                      onChange={(e) => setEditTimestamp(e.target.value)}
                      className="rounded border border-gray-300"
                    />
                  </td>
                  <td>
                    <select value={editStoreId} onChange={(e) => setEditStoreId(e.target.value)} className="rounded border border-gray-300">
                      <option value="">不明</option>
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="flex gap-2 py-1">
                    <button onClick={() => saveEdit(r.id)} className="text-blue-600 underline">保存</button>
                    <button onClick={() => setEditingId(null)} className="text-gray-400 underline">キャンセル</button>
                  </td>
                </>
              ) : (
                <>
                  <td className="py-1">{r.employee.name}</td>
                  <td>{PUNCH_TYPE_LABEL_JA[r.type]}</td>
                  <td>
                    {new Intl.DateTimeFormat("ja-JP", {
                      timeZone: "Asia/Tokyo",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    }).format(new Date(r.timestamp))}
                  </td>
                  <td>{r.store?.name ?? "不明"}</td>
                  <td>
                    <button onClick={() => startEdit(r)} className="text-blue-600 underline">修正</button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rounded-xl border border-gray-200 p-4">
        <h2 className="mb-3 font-semibold">打刻を補登する</h2>
        <form onSubmit={createRecord} className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            従業員
            <select value={newEmployeeId} onChange={(e) => setNewEmployeeId(e.target.value)} className="rounded border border-gray-300 px-2 py-1" required>
              <option value="">選択してください</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            種別
            <select value={newType} onChange={(e) => setNewType(e.target.value as PunchType)} className="rounded border border-gray-300 px-2 py-1">
              {PUNCH_TYPES.map((t) => (
                <option key={t} value={t}>{PUNCH_TYPE_LABEL_JA[t]}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            日時
            <input
              type="datetime-local"
              value={newTimestamp}
              onChange={(e) => setNewTimestamp(e.target.value)}
              className="rounded border border-gray-300 px-2 py-1"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            店舗
            <select value={newStoreId} onChange={(e) => setNewStoreId(e.target.value)} className="rounded border border-gray-300 px-2 py-1">
              <option value="">不明</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">補登</button>
        </form>
      </div>
    </div>
  );
}
