import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TEEN PLAN",
  description: "TEEN PLAN",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
