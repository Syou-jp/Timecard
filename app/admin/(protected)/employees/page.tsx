"use client";

import { useCallback, useEffect, useState } from "react";

type Employee = {
  id: string;
  name: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
};

async function fetchEmployees(): Promise<Employee[] | null> {
  const res = await fetch("/api/admin/employees");
  if (!res.ok) return null;
  return (await res.json()).employees;
}

export default function AdminEmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async () => {
    const nextEmployees = await fetchEmployees();
    if (nextEmployees) setEmployees(nextEmployees);
  }, []);

  useEffect(() => {
    let active = true;
    fetchEmployees().then((nextEmployees) => {
      if (active && nextEmployees) setEmployees(nextEmployees);
    });
    return () => {
      active = false;
    };
  }, []);

  async function createEmployee(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const res = await fetch("/api/admin/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "作成に失敗しました");
      return;
    }
    setName("");
    setPhone("");
    setPassword("");
    setMessage("従業員アカウントを作成しました");
    await load();
  }

  async function toggleActive(emp: Employee) {
    await fetch(`/api/admin/employees/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !emp.isActive }),
    });
    await load();
  }

  async function submitResetPassword(id: string) {
    if (!newPassword) return;
    const res = await fetch(`/api/admin/employees/${id}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    if (res.ok) {
      setMessage("パスワードを再設定しました");
      setResetTargetId(null);
      setNewPassword("");
    } else {
      setMessage("パスワード再設定に失敗しました");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">従業員管理</h1>
      {message && <p className="text-sm text-blue-700">{message}</p>}

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500">
            <th className="py-1">氏名</th>
            <th>電話番号</th>
            <th>状態</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {employees.map((emp) => (
            <tr key={emp.id} className="border-b border-gray-100">
              <td className="py-1">{emp.name}</td>
              <td>{emp.phone}</td>
              <td>{emp.isActive ? "有効" : "停止中"}</td>
              <td className="flex flex-wrap gap-3 py-1">
                <button onClick={() => toggleActive(emp)} className="text-blue-600 underline">
                  {emp.isActive ? "停止する" : "有効化する"}
                </button>
                {resetTargetId === emp.id ? (
                  <span className="flex items-center gap-1">
                    <input
                      type="text"
                      placeholder="新しいパスワード"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="rounded border border-gray-300 px-1"
                    />
                    <button onClick={() => submitResetPassword(emp.id)} className="text-blue-600 underline">確定</button>
                    <button onClick={() => setResetTargetId(null)} className="text-gray-400 underline">キャンセル</button>
                  </span>
                ) : (
                  <button onClick={() => setResetTargetId(emp.id)} className="text-gray-500 underline">
                    パスワード再設定
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rounded-xl border border-gray-200 p-4">
        <h2 className="mb-3 font-semibold">従業員アカウントを作成</h2>
        <form onSubmit={createEmployee} className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            氏名
            <input value={name} onChange={(e) => setName(e.target.value)} required className="rounded border border-gray-300 px-2 py-1" />
          </label>
          <label className="flex flex-col gap-1">
            電話番号
            <input value={phone} onChange={(e) => setPhone(e.target.value)} required className="rounded border border-gray-300 px-2 py-1" />
          </label>
          <label className="flex flex-col gap-1">
            初期パスワード
            <input value={password} onChange={(e) => setPassword(e.target.value)} required className="rounded border border-gray-300 px-2 py-1" />
          </label>
          <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">作成</button>
        </form>
      </div>
    </div>
  );
}
