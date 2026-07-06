import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "J.J. Technical Trading OS",
  description: "テクニカル分析の学習支援ツール(投資助言ではありません)",
};

export const viewport: Viewport = {
  themeColor: "#0D1420",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
