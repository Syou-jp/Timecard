import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ngrok などトンネル経由の開発時アクセスを許可（本番ビルドには影響しない）
  allowedDevOrigins: ["*.ngrok-free.dev", "*.ngrok-free.app", "*.ngrok.io"],
};

export default nextConfig;
