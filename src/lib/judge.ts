import type { Candle, Judgement, Vote } from "./types";
import { sma, rsiLast, volAvg } from "./indicators";

/**
 * シグナル判定エンジン v1
 * 5指標の投票を -100〜+100 に正規化。
 * ※ テクニカル指標の状態表示であり、売買の推奨ではありません。
 */
export function judge(cs: Candle[]): Judgement {
  const n = cs.length - 1;
  const last = cs[n].c;
  const s5 = sma(cs, 5);
  const s25 = sma(cs, 25);
  const r = rsiLast(cs);
  const votes: Vote[] = [];

  const a5 = s5[n] ?? last, a25 = s25[n] ?? last;
  const b5 = s5[n - 1] ?? a5, b25 = s25[n - 1] ?? a25;
  const gc = a5 > a25 && b5 <= b25;
  const dc = a5 < a25 && b5 >= b25;
  votes.push({
    ind: "SMA 5/25", zukan: "移動平均線 (SMA)",
    val: a5 > a25 ? "短期 > 中期" : "短期 < 中期",
    vote: gc ? 2 : dc ? -2 : a5 > a25 ? 1 : -1,
    why: gc ? "ゴールデンクロス発生。上昇転換の代表的サイン"
      : dc ? "デッドクロス発生。下落転換の代表的サイン"
      : a5 > a25 ? "短期線が中期線の上。上昇基調を維持"
      : "短期線が中期線の下。下落基調が継続",
  });

  votes.push({
    ind: "RSI (14)", zukan: "RSI",
    val: r.toFixed(1),
    vote: r < 30 ? 2 : r < 40 ? 1 : r > 70 ? -2 : r > 60 ? -1 : 0,
    why: r < 30 ? "30割れ = 売られすぎ圏。反発を意識する水準"
      : r > 70 ? "70超え = 買われすぎ圏。過熱に注意"
      : "中立圏。RSI単独ではシグナルなし",
  });

  const prev25 = s25[n - 5] ?? a25;
  const slopeUp = a25 - prev25 > 0;
  votes.push({
    ind: "25日線の傾き", zukan: "移動平均線 (SMA)",
    val: slopeUp ? "上向き" : "下向き",
    vote: slopeUp ? 1 : -1,
    why: slopeUp ? "中期トレンドは上向き。押し目買いが機能しやすい地合い"
      : "中期トレンドは下向き。戻り売りが優勢になりやすい地合い",
  });

  const dev = ((last - a25) / a25) * 100;
  votes.push({
    ind: "25日線乖離率", zukan: "移動平均乖離率",
    val: dev.toFixed(1) + "%",
    vote: dev > 8 ? -1 : dev < -8 ? 1 : 0,
    why: Math.abs(dev) > 8 ? "移動平均から大きく乖離。平均回帰の力が働きやすい"
      : "乖離は正常範囲内",
  });

  const vA = volAvg(cs);
  const vNow = cs[n].v;
  const up = cs[n].c > cs[n].o;
  const spike = vA > 0 && vNow > vA * 1.3;
  votes.push({
    ind: "出来高", zukan: "出来高",
    val: spike ? "急増" : "平常",
    vote: spike ? (up ? 1 : -1) : 0,
    why: spike
      ? up ? "陽線 + 出来高急増。買いの勢いに裏付けあり" : "陰線 + 出来高急増。売り圧力に注意"
      : "出来高は平常。値動きの信頼度は中程度",
  });

  const raw = votes.reduce((s, v) => s + v.vote, 0);
  const score = Math.max(-100, Math.min(100, Math.round((raw / 7) * 100)));
  return { score, votes, last };
}
