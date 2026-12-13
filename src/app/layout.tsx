import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/local/store";

export const metadata: Metadata = {
  title: "TEEN PLAN",
  description: "TEEN PLAN",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
