import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 纯前端：构建产物是一堆静态文件（out/），后面直接塞进 APK 的 WebView
  output: "export",
  // 本机用 127.0.0.1 / localhost 打开都算同源，否则开发模式会拦截 HMR 等 dev 资源
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
