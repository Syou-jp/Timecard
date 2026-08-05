import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "湯音の森・湯音の櫻｜勤怠管理システム",
  description: "湯音の森・湯音の櫻の従業員向け勤怠管理システムです。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
