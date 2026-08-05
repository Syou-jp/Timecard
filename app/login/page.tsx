"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "ログインに失敗しました");
        return;
      }
      router.push("/punch");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="mb-8 text-center text-2xl font-bold">タイムカード ログイン</h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm text-gray-600">
          アカウント
          <input
            className="rounded-lg border border-gray-300 px-4 py-3 text-lg"
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            autoFocus
            autoComplete="username"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-gray-600">
          パスワード
          <input
            className="rounded-lg border border-gray-300 px-4 py-3 text-lg"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="mt-2 rounded-lg bg-blue-600 py-3 text-lg font-semibold text-white disabled:opacity-50"
        >
          {loading ? "ログイン中..." : "ログイン"}
        </button>
        <Link href="/admin/login" className="text-center text-sm text-gray-500 underline">
          管理者ログインはこちら
        </Link>
      </form>
    </main>
  );
}
