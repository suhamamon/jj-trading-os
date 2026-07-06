import type { Candle } from "./types";

/** 単純移動平均線。期間未満はnull */
export function sma(cs: Candle[], p: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < cs.length; i++) {
    sum += cs[i].c;
    if (i >= p) sum -= cs[i - p].c;
    out.push(i >= p - 1 ? sum / p : null);
  }
  return out;
}

/** RSI(直近値のみ) */
export function rsiLast(cs: Candle[], p = 14): number {
  if (cs.length < p + 1) return 50;
  let g = 0, l = 0;
  for (let i = cs.length - p; i < cs.length; i++) {
    const d = cs[i].c - cs[i - 1].c;
    if (d >= 0) g += d; else l -= d;
  }
  if (l === 0) return 100;
  return 100 - 100 / (1 + g / l);
}

/** 出来高の直近平均 */
export function volAvg(cs: Candle[], p = 20): number {
  const s = cs.slice(-p);
  return s.reduce((a, c) => a + c.v, 0) / s.length;
}
