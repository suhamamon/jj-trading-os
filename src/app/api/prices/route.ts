import { NextRequest, NextResponse } from "next/server";
import type { Candle } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * 価格取得API(サーバー側プロキシ)
 * - crypto: Binance公開API(キー不要、5分キャッシュ)
 * - 株/ETF: Stooq無料CSV(キー不要、日足、1時間キャッシュ)
 * 将来ここに J-Quants / Alpha Vantage アダプタを追加する。
 */
export async function GET(req: NextRequest) {
  const cls = req.nextUrl.searchParams.get("cls") ?? "";
  const symbol = (req.nextUrl.searchParams.get("symbol") ?? "").trim();
  if (!symbol) return NextResponse.json({ error: "symbol required" }, { status: 400 });

  try {
    const candles = cls === "crypto" ? await fromBinance(symbol) : await fromStooq(symbol, cls);
    if (!candles.length) return NextResponse.json({ error: "no data" }, { status: 404 });
    return NextResponse.json({ candles: candles.slice(-120) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}

async function fromBinance(symbol: string): Promise<Candle[]> {
  let s = symbol.toUpperCase();
  if (!/(USDT|USDC|BUSD|JPY|BTC|ETH)$/.test(s)) s += "USDT";
  const url = `https://api.binance.com/api/v3/klines?symbol=${s}&interval=1d&limit=120`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`Binance ${res.status}`);
  const rows: unknown[][] = await res.json();
  return rows.map((r) => ({
    t: Number(r[0]),
    o: Number(r[1]), h: Number(r[2]), l: Number(r[3]), c: Number(r[4]),
    v: Number(r[5]),
  }));
}

async function fromStooq(symbol: string, cls: string): Promise<Candle[]> {
  const suffix = cls === "jp_stock" || cls === "etf_jp" ? ".jp" : ".us";
  const s = symbol.toLowerCase().replace(/\.(jp|us)$/, "") + suffix;
  const url = `https://stooq.com/q/d/l/?s=${s}&i=d`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`Stooq ${res.status}`);
  const text = await res.text();
  const lines = text.trim().split("\n");
  if (lines.length < 2 || !lines[0].startsWith("Date")) throw new Error("銘柄コードを確認してください(データなし)");
  const out: Candle[] = [];
  for (let i = 1; i < lines.length; i++) {
    const [d, o, h, l, c, v] = lines[i].split(",");
    const t = Date.parse(d);
    if (!Number.isFinite(t)) continue;
    out.push({ t, o: +o, h: +h, l: +l, c: +c, v: +(v ?? 0) || 0 });
  }
  return out;
}
