import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LogoutButton from "./logout-button";

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/admin/login");
  }

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between">
        <nav className="flex gap-4 text-sm font-medium">
          <a href="/admin" className="hover:underline">
            ダッシュボード
          </a>
          <a href="/admin/records" className="hover:underline">
            打刻記録
          </a>
          <a href="/admin/employees" className="hover:underline">
            従業員
          </a>
          <a href="/admin/stores" className="hover:underline">
            店舗設定
          </a>
        </nav>
        <LogoutButton />
      </header>
      {children}
    </div>
  );
}
