export default function AdminDashboardPage() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-xl font-bold">管理者ダッシュボード</h1>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <a href="/admin/records" className="rounded-xl border border-gray-200 p-4 hover:bg-gray-50">
          <p className="font-semibold">打刻記録</p>
          <p className="text-sm text-gray-500">閲覧・エクスポート・修正</p>
        </a>
        <a href="/admin/employees" className="rounded-xl border border-gray-200 p-4 hover:bg-gray-50">
          <p className="font-semibold">従業員管理</p>
          <p className="text-sm text-gray-500">アカウント作成・停止・パスワード再設定</p>
        </a>
        <a href="/admin/stores" className="rounded-xl border border-gray-200 p-4 hover:bg-gray-50">
          <p className="font-semibold">店舗設定</p>
          <p className="text-sm text-gray-500">森・櫻の座標設定</p>
        </a>
      </div>
      <a href="/board" className="text-sm text-blue-600 underline">
        状況ボードを見る
      </a>
    </div>
  );
}
