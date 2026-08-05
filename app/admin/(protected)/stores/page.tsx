"use client";

import { useCallback, useEffect, useState } from "react";

type Store = { id: string; name: string; latitude: number; longitude: number };

async function fetchStores(): Promise<Store[] | null> {
  const res = await fetch("/api/admin/stores");
  if (!res.ok) return null;
  return (await res.json()).stores;
}

export default function AdminStoresPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [name, setName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLat, setEditLat] = useState("");
  const [editLng, setEditLng] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const nextStores = await fetchStores();
    if (nextStores) setStores(nextStores);
  }, []);

  useEffect(() => {
    let active = true;
    fetchStores().then((nextStores) => {
      if (active && nextStores) setStores(nextStores);
    });
    return () => {
      active = false;
    };
  }, []);

  async function createStore(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const res = await fetch("/api/admin/stores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, latitude: parseFloat(latitude), longitude: parseFloat(longitude) }),
    });
    if (res.ok) {
      setName("");
      setLatitude("");
      setLongitude("");
      await load();
    } else {
      setMessage("作成に失敗しました");
    }
  }

  function startEdit(s: Store) {
    setEditingId(s.id);
    setEditLat(String(s.latitude));
    setEditLng(String(s.longitude));
  }

  async function saveEdit(id: string) {
    const res = await fetch(`/api/admin/stores/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude: parseFloat(editLat), longitude: parseFloat(editLng) }),
    });
    if (res.ok) {
      setEditingId(null);
      await load();
    } else {
      setMessage("更新に失敗しました");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">店舗設定</h1>
      {message && <p className="text-sm text-red-600">{message}</p>}

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="py-1">店舗名</th>
            <th>緯度</th>
            <th>経度</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {stores.map((s) => (
            <tr key={s.id} className="border-b border-gray-100">
              <td className="py-1">{s.name}</td>
              {editingId === s.id ? (
                <>
                  <td><input value={editLat} onChange={(e) => setEditLat(e.target.value)} className="w-24 rounded border border-gray-300 px-1" /></td>
                  <td><input value={editLng} onChange={(e) => setEditLng(e.target.value)} className="w-24 rounded border border-gray-300 px-1" /></td>
                  <td className="flex gap-2 py-1">
                    <button onClick={() => saveEdit(s.id)} className="text-blue-600 underline">保存</button>
                    <button onClick={() => setEditingId(null)} className="text-gray-400 underline">キャンセル</button>
                  </td>
                </>
              ) : (
                <>
                  <td>{s.latitude}</td>
                  <td>{s.longitude}</td>
                  <td><button onClick={() => startEdit(s)} className="text-blue-600 underline">修正</button></td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rounded-xl border border-gray-200 p-4">
        <h2 className="mb-3 font-semibold">店舗を追加</h2>
        <form onSubmit={createStore} className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            店舗名
            <input value={name} onChange={(e) => setName(e.target.value)} required className="rounded border border-gray-300 px-2 py-1" />
          </label>
          <label className="flex flex-col gap-1">
            緯度
            <input value={latitude} onChange={(e) => setLatitude(e.target.value)} required className="w-28 rounded border border-gray-300 px-2 py-1" />
          </label>
          <label className="flex flex-col gap-1">
            経度
            <input value={longitude} onChange={(e) => setLongitude(e.target.value)} required className="w-28 rounded border border-gray-300 px-2 py-1" />
          </label>
          <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">追加</button>
        </form>
      </div>
    </div>
  );
}
