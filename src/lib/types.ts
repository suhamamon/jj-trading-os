export type AssetClass = "crypto" | "jp_stock" | "us_stock" | "etf_jp" | "etf_us";

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

export type Vote = { ind: string; val: string; vote: number; why: string; zukan?: string };

export type Judgement = { score: number; votes: Vote[]; last: number };

export type WatchItem = {
  id: string;
  asset_class: AssetClass;
  symbol: string;
  name: string;
};

export type JournalRow = {
  id: string;
  symbol: string;
  asset_class: string;
  direction: "long" | "short";
  entry_price: number;
  exit_price: number | null;
  entry_at: string;
  exit_at: string | null;
  memo: string;
  emotion: number | null;
  tags: string[];
  signal_score: number | null;
  status: "open" | "closed";
};

export const CLASS_LABEL: Record<AssetClass, string> = {
  crypto: "仮想通貨",
  jp_stock: "日本株",
  us_stock: "米国株",
  etf_jp: "ETF(日)",
  etf_us: "ETF(米)",
};

export const CCY: Record<AssetClass, string> = {
  crypto: "USDT",
  jp_stock: "円",
  us_stock: "USD",
  etf_jp: "円",
  etf_us: "USD",
};
