"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { judge } from "@/lib/judge";
import { ZUKAN } from "@/lib/zukan";
import { CLASS_LABEL, CCY } from "@/lib/types";
import type { AssetClass, Candle, WatchItem, JournalRow } from "@/lib/types";
import CandleChart from "@/components/CandleChart";
import Gauge from "@/components/Gauge";
import { C, Card, Pill, inputStyle, fmtPrice } from "@/components/ui";

const DEFAULT_WATCHLIST: Omit<WatchItem, "id">[] = [
  { asset_class: "crypto", symbol: "BTCUSDT", name: "ビットコイン" },
  { asset_class: "jp_stock", symbol: "7203", name: "トヨタ自動車" },
  { asset_class: "us_stock", symbol: "AAPL", name: "Apple" },
  { asset_class: "etf_jp", symbol: "1655", name: "iS S&P500 ETF" },
];

type Tab = "home" | "signal" | "journal" | "stats" | "zukan";
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "home", label: "ホーム", icon: "◈" },
  { id: "signal", label: "判定", icon: "◉" },
  { id: "journal", label: "日記", icon: "✎" },
  { id: "stats", label: "分析", icon: "▤" },
  { id: "zukan", label: "図鑑", icon: "❖" },
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!authReady) {
    return <Shell><div className="text-center py-20 text-sm" style={{ color: C.mut }}>読み込み中…</div></Shell>;
  }
  if (!session) return <Shell><Login /></Shell>;
  return <Main />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen font-sans" style={{ background: C.bg, color: C.text }}>
      <div className="max-w-md mx-auto pb-24">
        <header className="px-4 pt-5 pb-3 flex items-baseline justify-between">
          <div>
            <div className="text-[10px] tracking-[0.3em] font-semibold" style={{ color: C.amber }}>J.J. TECHNICAL</div>
            <h1 className="text-xl font-bold tracking-wide">Trading OS</h1>
          </div>
          <div className="text-[10px] text-right leading-tight" style={{ color: C.mut }}>
            学習支援ツール<br />投資助言ではありません
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

/* ================= ログイン ================= */
function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setBusy(true);
    setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
    if (error) setErr("メールアドレスまたはパスワードが違います");
    setBusy(false);
  };

  return (
    <main className="px-4 pt-10">
      <Card>
        <div className="text-sm font-bold mb-4">ログイン</div>
        <input
          type="email" placeholder="メールアドレス" value={email} autoComplete="email"
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg px-3 py-2.5 text-sm mb-2" style={inputStyle}
        />
        <input
          type="password" placeholder="パスワード" value={pw} autoComplete="current-password"
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && signIn()}
          className="w-full rounded-lg px-3 py-2.5 text-sm mb-3" style={inputStyle}
        />
        {err && <div className="text-xs mb-2" style={{ color: C.up }}>{err}</div>}
        <button
          onClick={signIn} disabled={busy}
          className="w-full py-2.5 rounded-lg font-bold text-sm disabled:opacity-50"
          style={{ background: C.amber, color: "#1a1408" }}
        >{busy ? "確認中…" : "ログイン"}</button>
        <div className="text-[10px] mt-3 leading-relaxed" style={{ color: C.mut }}>
          アカウントはSupabaseダッシュボードの Authentication → Users で作成したものを使用します。
        </div>
      </Card>
    </main>
  );
}

/* ================= 本体 ================= */
function Main() {
  const [tab, setTab] = useState<Tab>("home");
  const [watch, setWatch] = useState<WatchItem[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [prices, setPrices] = useState<Record<string, Candle[]>>({});
  const [priceErr, setPriceErr] = useState<Record<string, string>>({});
  const [journal, setJournal] = useState<JournalRow[]>([]);
  const [notice, setNotice] = useState("");

  const key = (w: Pick<WatchItem, "asset_class" | "symbol">) => `${w.asset_class}:${w.symbol}`;

  /* --- ウォッチリスト読み込み(初回はデフォルト銘柄を投入) --- */
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("watchlist").select("*").order("created_at");
      if (error) { setNotice("ウォッチリストの読み込みに失敗: " + error.message); return; }
      if (data && data.length > 0) {
        setWatch(data as WatchItem[]);
        setSelId((data[0] as WatchItem).id);
      } else {
        const { data: seeded, error: e2 } = await supabase
          .from("watchlist").insert(DEFAULT_WATCHLIST).select();
        if (e2) { setNotice("初期銘柄の登録に失敗: " + e2.message); return; }
        setWatch((seeded ?? []) as WatchItem[]);
        if (seeded?.[0]) setSelId((seeded[0] as WatchItem).id);
      }
    })();
    loadJournal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadJournal = async () => {
    const { data } = await supabase.from("journal").select("*").order("created_at", { ascending: false });
    setJournal((data ?? []) as JournalRow[]);
  };

  /* --- 価格取得 --- */
  const fetchPrices = useCallback(async (w: WatchItem) => {
    const k = key(w);
    try {
      const res = await fetch(`/api/prices?cls=${w.asset_class}&symbol=${encodeURIComponent(w.symbol)}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "取得失敗");
      setPrices((p) => ({ ...p, [k]: j.candles }));
      setPriceErr((p) => ({ ...p, [k]: "" }));
    } catch (e) {
      setPriceErr((p) => ({ ...p, [k]: e instanceof Error ? e.message : "取得失敗" }));
    }
  }, []);

  useEffect(() => {
    watch.forEach((w) => { if (!prices[key(w)]) fetchPrices(w); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch]);

  const sel = watch.find((w) => w.id === selId) ?? watch[0];
  const selCandles = sel ? prices[key(sel)] : undefined;
  const selJudge = useMemo(
    () => (selCandles && selCandles.length > 30 ? judge(selCandles) : null),
    [selCandles]
  );

  /* --- 日記 --- */
  const [form, setForm] = useState({
    symbol: "", asset_class: "crypto" as AssetClass, direction: "long" as "long" | "short",
    entry: "", exit: "", memo: "", emotion: 3, tags: "", signal_score: null as number | null,
  });

  const prefillFromSignal = () => {
    if (!sel || !selJudge) return;
    const autoTags = selJudge.votes.filter((v) => v.vote !== 0).map((v) => v.ind);
    setForm({
      symbol: sel.symbol, asset_class: sel.asset_class, direction: "long",
      entry: String(selJudge.last), exit: "", memo: "", emotion: 3,
      tags: autoTags.join(", "), signal_score: selJudge.score,
    });
    setTab("journal");
  };

  const addJournal = async () => {
    if (!form.symbol || !form.entry) { setNotice("銘柄とエントリー価格は必須です"); return; }
    const hasExit = form.exit.trim() !== "";
    const { error } = await supabase.from("journal").insert({
      symbol: form.symbol,
      asset_class: form.asset_class,
      direction: form.direction,
      entry_price: Number(form.entry),
      exit_price: hasExit ? Number(form.exit) : null,
      exit_at: hasExit ? new Date().toISOString() : null,
      memo: form.memo,
      emotion: form.emotion,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      signal_score: form.signal_score,
      status: hasExit ? "closed" : "open",
    });
    if (error) { setNotice("保存に失敗: " + error.message); return; }
    setForm({ ...form, symbol: "", entry: "", exit: "", memo: "", tags: "", signal_score: null });
    setNotice("記録しました");
    loadJournal();
  };

  const closePosition = async (j: JournalRow) => {
    const v = window.prompt(`${j.symbol} の決済価格を入力`, String(j.entry_price));
    if (v == null || v.trim() === "" || Number.isNaN(Number(v))) return;
    await supabase.from("journal").update({
      exit_price: Number(v), exit_at: new Date().toISOString(), status: "closed",
    }).eq("id", j.id);
    loadJournal();
  };

  const deleteJournal = async (j: JournalRow) => {
    if (!window.confirm("この記録を削除しますか?")) return;
    await supabase.from("journal").delete().eq("id", j.id);
    loadJournal();
  };

  /* --- 分析 --- */
  const closed = journal.filter((j) => j.status === "closed" && j.exit_price != null);
  const pnlPct = (j: JournalRow) => {
    const p = j.direction === "long" ? j.exit_price! - j.entry_price : j.entry_price - j.exit_price!;
    return (p / j.entry_price) * 100;
  };
  const wins = closed.filter((j) => pnlPct(j) > 0);
  const winRate = closed.length ? Math.round((wins.length / closed.length) * 100) : 0;
  const gp = wins.reduce((s, j) => s + pnlPct(j), 0);
  const gl = closed.filter((j) => pnlPct(j) <= 0).reduce((s, j) => s - pnlPct(j), 0);
  const pf = gl > 0 ? (gp / gl).toFixed(2) : closed.length ? "∞" : "—";
  const tagStats = useMemo(() => {
    const m: Record<string, { n: number; w: number }> = {};
    closed.forEach((j) => (j.tags ?? []).forEach((t) => {
      m[t] = m[t] || { n: 0, w: 0 };
      m[t].n++; if (pnlPct(j) > 0) m[t].w++;
    }));
    return Object.entries(m)
      .map(([t, v]) => ({ t, n: v.n, wr: Math.round((v.w / v.n) * 100) }))
      .sort((a, b) => b.wr - a.wr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journal]);
  const worstTag = tagStats.length ? tagStats[tagStats.length - 1] : null;

  /* --- 銘柄追加 --- */
  const [addForm, setAddForm] = useState({ asset_class: "jp_stock" as AssetClass, symbol: "", name: "" });
  const addWatch = async () => {
    if (!addForm.symbol || !addForm.name) return;
    const { data, error } = await supabase.from("watchlist")
      .insert({ ...addForm, symbol: addForm.symbol.toUpperCase() }).select();
    if (error) { setNotice("追加に失敗: " + error.message); return; }
    if (data?.[0]) setWatch((w) => [...w, data[0] as WatchItem]);
    setAddForm({ ...addForm, symbol: "", name: "" });
  };
  const removeWatch = async (w: WatchItem) => {
    if (!window.confirm(`${w.name} をウォッチリストから外しますか?`)) return;
    await supabase.from("watchlist").delete().eq("id", w.id);
    setWatch((ws) => ws.filter((x) => x.id !== w.id));
  };

  return (
    <Shell>
      <main className="px-4 space-y-3">
        {notice && (
          <div className="text-xs px-3 py-2 rounded-lg flex justify-between items-center"
            style={{ background: C.panel2, border: `1px solid ${C.line}`, color: C.amber }}>
            <span>{notice}</span>
            <button onClick={() => setNotice("")} style={{ color: C.mut }}>✕</button>
          </div>
        )}

        {/* ===== ホーム ===== */}
        {tab === "home" && (<>
          <Card>
            <div className="flex justify-between items-center">
              <div>
                <div className="text-xs" style={{ color: C.mut }}>勝率(決済済)</div>
                <div className="font-mono text-2xl font-bold mt-1">{winRate}<span className="text-sm">%</span></div>
              </div>
              <div className="text-right">
                <div className="text-xs" style={{ color: C.mut }}>PF</div>
                <div className="font-mono text-2xl font-bold" style={{ color: C.amber }}>{pf}</div>
              </div>
              <div className="text-right">
                <div className="text-xs" style={{ color: C.mut }}>記録</div>
                <div className="font-mono text-2xl font-bold">{journal.length}<span className="text-sm">件</span></div>
              </div>
            </div>
          </Card>

          <div className="text-xs font-semibold tracking-widest pt-1" style={{ color: C.mut }}>ウォッチリスト</div>
          {watch.map((w) => {
            const cs = prices[key(w)];
            const err = priceErr[key(w)];
            const j = cs && cs.length > 30 ? judge(cs) : null;
            const col = !j ? C.mut : j.score >= 40 ? C.up : j.score <= -40 ? C.down : C.mut;
            return (
              <Card key={w.id} onClick={() => { setSelId(w.id); setTab("signal"); }}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{w.name}</span>
                      <Pill>{CLASS_LABEL[w.asset_class]}</Pill>
                    </div>
                    <div className="font-mono text-sm mt-0.5" style={{ color: C.mut }}>
                      {w.symbol}{j ? ` ・ ${fmtPrice(j.last, CCY[w.asset_class])}` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    {err ? (
                      <div className="text-[10px] max-w-[110px]" style={{ color: C.down }}>{err}</div>
                    ) : j ? (<>
                      <div className="font-mono text-xl font-bold" style={{ color: col }}>
                        {j.score > 0 ? "+" : ""}{j.score}
                      </div>
                      <div className="text-[10px]" style={{ color: col }}>
                        {j.score >= 40 ? "買い寄り" : j.score <= -40 ? "売り寄り" : "中立"}
                      </div>
                    </>) : (
                      <div className="text-xs" style={{ color: C.mut }}>取得中…</div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}

          <Card>
            <div className="text-xs font-semibold tracking-widest mb-3" style={{ color: C.mut }}>銘柄を追加</div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <select value={addForm.asset_class}
                onChange={(e) => setAddForm({ ...addForm, asset_class: e.target.value as AssetClass })}
                className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
                {(Object.keys(CLASS_LABEL) as AssetClass[]).map((k) => (
                  <option key={k} value={k}>{CLASS_LABEL[k]}</option>
                ))}
              </select>
              <input placeholder="コード (例: 9101, VOO)" value={addForm.symbol}
                onChange={(e) => setAddForm({ ...addForm, symbol: e.target.value })}
                className="rounded-lg px-3 py-2 text-sm font-mono" style={inputStyle} />
            </div>
            <div className="flex gap-2">
              <input placeholder="表示名 (例: 郵船)" value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                className="flex-1 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
              <button onClick={addWatch} className="px-4 rounded-lg font-bold text-sm"
                style={{ background: C.amber, color: "#1a1408" }}>追加</button>
            </div>
            {watch.length > 0 && (
              <div className="flex gap-1.5 mt-3 flex-wrap">
                {watch.map((w) => (
                  <button key={w.id} onClick={() => removeWatch(w)} className="text-[10px] px-2 py-1 rounded-full"
                    style={{ background: C.panel2, color: C.mut, border: `1px solid ${C.line}` }}>
                    {w.name} ✕
                  </button>
                ))}
              </div>
            )}
          </Card>
          <button onClick={() => supabase.auth.signOut()} className="w-full py-2 text-xs" style={{ color: C.mut }}>
            ログアウト
          </button>
        </>)}

        {/* ===== シグナル判定 ===== */}
        {tab === "signal" && sel && (<>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {watch.map((w) => (
              <button key={w.id} onClick={() => setSelId(w.id)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap"
                style={{
                  background: sel.id === w.id ? C.amber : C.panel,
                  color: sel.id === w.id ? "#1a1408" : C.mut,
                  border: `1px solid ${sel.id === w.id ? C.amber : C.line}`,
                }}>{w.symbol}</button>
            ))}
          </div>

          {!selCandles && !priceErr[key(sel)] && (
            <Card><div className="text-center py-8 text-sm" style={{ color: C.mut }}>価格データ取得中…</div></Card>
          )}
          {priceErr[key(sel)] && (
            <Card>
              <div className="text-sm" style={{ color: C.down }}>データ取得エラー: {priceErr[key(sel)]}</div>
              <button onClick={() => fetchPrices(sel)} className="mt-2 text-xs underline" style={{ color: C.amber }}>再試行</button>
            </Card>
          )}

          {selCandles && selJudge && (<>
            <Card>
              <div className="flex justify-between items-baseline mb-2">
                <div className="font-bold">
                  {sel.name} <span className="font-mono text-sm" style={{ color: C.mut }}>{fmtPrice(selJudge.last, CCY[sel.asset_class])}</span>
                </div>
                <div className="text-[10px]" style={{ color: C.mut }}>日足 ─ <span style={{ color: C.amber }}>25日線</span></div>
              </div>
              <CandleChart candles={selCandles} />
              <div className="text-[10px] mt-2 text-center" style={{ color: C.mut }}>
                日本式配色:<span style={{ color: C.up }}> ■ 陽線</span> /<span style={{ color: C.down }}> ■ 陰線</span>
              </div>
            </Card>
            <Card><Gauge score={selJudge.score} /></Card>
            <div className="text-xs font-semibold tracking-widest pt-1" style={{ color: C.mut }}>判定根拠(タップで図鑑へ)</div>
            {selJudge.votes.map((v, i) => (
              <Card key={i} className="!p-3" onClick={() => setTab("zukan")}>
                <div className="flex justify-between items-center">
                  <div className="font-semibold text-sm">{v.ind}</div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs" style={{ color: C.mut }}>{v.val}</span>
                    <span className="font-mono text-sm font-bold w-8 text-right"
                      style={{ color: v.vote > 0 ? C.up : v.vote < 0 ? C.down : C.mut }}>
                      {v.vote > 0 ? "+" + v.vote : v.vote}
                    </span>
                  </div>
                </div>
                <div className="text-xs mt-1 leading-relaxed" style={{ color: C.mut }}>{v.why}</div>
              </Card>
            ))}
            <button onClick={prefillFromSignal} className="w-full py-3 rounded-xl font-bold text-sm"
              style={{ background: C.amber, color: "#1a1408" }}>
              この判定を添えて日記を書く
            </button>
          </>)}
        </>)}

        {/* ===== 売買日記 ===== */}
        {tab === "journal" && (<>
          <Card>
            <div className="text-xs font-semibold tracking-widest mb-3" style={{ color: C.mut }}>
              新規記録{form.signal_score != null && (
                <span className="ml-2" style={{ color: C.amber }}>判定スコア {form.signal_score > 0 ? "+" : ""}{form.signal_score} を添付</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <input placeholder="銘柄コード" value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                className="rounded-lg px-3 py-2 text-sm font-mono" style={inputStyle} />
              <select value={form.asset_class}
                onChange={(e) => setForm({ ...form, asset_class: e.target.value as AssetClass })}
                className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
                {(Object.keys(CLASS_LABEL) as AssetClass[]).map((k) => (
                  <option key={k} value={k}>{CLASS_LABEL[k]}</option>
                ))}
              </select>
              <select value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value as "long" | "short" })}
                className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
                <option value="long">ロング</option>
                <option value="short">ショート</option>
              </select>
              <select value={form.emotion}
                onChange={(e) => setForm({ ...form, emotion: Number(e.target.value) })}
                className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>感情 {"★".repeat(n)}</option>)}
              </select>
              <input placeholder="エントリー価格" inputMode="decimal" value={form.entry}
                onChange={(e) => setForm({ ...form, entry: e.target.value })}
                className="rounded-lg px-3 py-2 text-sm font-mono" style={inputStyle} />
              <input placeholder="決済価格(未決済は空欄)" inputMode="decimal" value={form.exit}
                onChange={(e) => setForm({ ...form, exit: e.target.value })}
                className="rounded-lg px-3 py-2 text-sm font-mono" style={inputStyle} />
            </div>
            <input placeholder="根拠タグ(カンマ区切り: GC, 押し目, 焦り)" value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={inputStyle} />
            <textarea placeholder="想定シナリオ・振り返りメモ" value={form.memo} rows={2}
              onChange={(e) => setForm({ ...form, memo: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-sm mb-2" style={inputStyle} />
            <button onClick={addJournal} className="w-full py-2.5 rounded-lg font-bold text-sm"
              style={{ background: C.amber, color: "#1a1408" }}>記録する</button>
          </Card>

          {journal.length === 0 && (
            <Card><div className="text-center text-sm py-6" style={{ color: C.mut }}>
              まだ記録がありません。最初のトレードを記録しましょう。
            </div></Card>
          )}
          {journal.map((j) => {
            const isOpen = j.status === "open";
            const p = isOpen ? null : pnlPct(j);
            return (
              <Card key={j.id} className="!p-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{j.symbol}</span>
                    <Pill color={j.direction === "long" ? C.up : C.down}>{j.direction === "long" ? "ロング" : "ショート"}</Pill>
                    {isOpen && <Pill color={C.amber}>保有中</Pill>}
                  </div>
                  {p != null && (
                    <span className="font-mono font-bold" style={{ color: p > 0 ? C.up : C.down }}>
                      {p > 0 ? "+" : ""}{p.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="font-mono text-xs mt-1" style={{ color: C.mut }}>
                  {j.entry_price.toLocaleString()}{j.exit_price != null ? ` → ${j.exit_price.toLocaleString()}` : " → (未決済)"}
                  {j.signal_score != null && ` ・ 判定 ${j.signal_score > 0 ? "+" : ""}${j.signal_score}`}
                </div>
                {j.memo && <div className="text-xs mt-1.5 leading-relaxed" style={{ color: C.mut }}>{j.memo}</div>}
                <div className="flex gap-1.5 mt-2 flex-wrap items-center">
                  {(j.tags ?? []).map((t) => <Pill key={t} color={C.amber}>{t}</Pill>)}
                  {j.emotion != null && <Pill>感情 {"★".repeat(j.emotion)}</Pill>}
                  <span className="flex-1" />
                  {isOpen && (
                    <button onClick={() => closePosition(j)} className="text-[11px] font-bold px-2 py-1 rounded"
                      style={{ background: C.panel2, color: C.amber, border: `1px solid ${C.line}` }}>決済</button>
                  )}
                  <button onClick={() => deleteJournal(j)} className="text-[11px] px-2 py-1 rounded"
                    style={{ color: C.mut }}>削除</button>
                </div>
              </Card>
            );
          })}
        </>)}

        {/* ===== 勝率分析 ===== */}
        {tab === "stats" && (<>
          <div className="grid grid-cols-3 gap-2">
            {[["勝率", winRate + "%"], ["PF", pf], ["決済済", closed.length + "件"]].map(([k, v]) => (
              <Card key={k} className="!p-3 text-center">
                <div className="text-[10px]" style={{ color: C.mut }}>{k}</div>
                <div className="font-mono text-lg font-bold mt-1" style={{ color: C.amber }}>{v}</div>
              </Card>
            ))}
          </div>
          <Card>
            <div className="text-xs font-semibold tracking-widest mb-3" style={{ color: C.mut }}>根拠タグ別の勝率</div>
            {tagStats.length === 0 && (
              <div className="text-sm py-4 text-center" style={{ color: C.mut }}>
                決済済みの記録にタグを付けると、ここに集計が表示されます。
              </div>
            )}
            {tagStats.map((s) => (
              <div key={s.t} className="mb-2.5">
                <div className="flex justify-between text-xs mb-1">
                  <span>{s.t} <span style={{ color: C.mut }}>({s.n}件)</span></span>
                  <span className="font-mono font-bold" style={{ color: s.wr >= 50 ? C.up : C.down }}>{s.wr}%</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: C.panel2 }}>
                  <div className="h-2 rounded-full" style={{ width: s.wr + "%", background: s.wr >= 50 ? C.up : C.down }} />
                </div>
              </div>
            ))}
          </Card>
          {worstTag && worstTag.wr < 50 && worstTag.n >= 2 && (
            <Card>
              <div className="text-xs font-semibold tracking-widest mb-2" style={{ color: C.amber }}>◈ インサイト</div>
              <div className="text-sm leading-relaxed">
                「{worstTag.t}」タグ付きトレードの勝率が {worstTag.wr}% と低めです({worstTag.n}件)。
                このタグの記録を読み返し、共通する崩れ方がないか確認してみては?
              </div>
              <div className="text-[10px] mt-2" style={{ color: C.mut }}>※ あなた自身の記録データからの集計です</div>
            </Card>
          )}
        </>)}

        {/* ===== 図鑑 ===== */}
        {tab === "zukan" && (<>
          {(["指標", "ローソク足", "パターン"] as const).map((cat) => (
            <div key={cat}>
              <div className="text-xs font-semibold tracking-widest pt-1 pb-2" style={{ color: C.mut }}>{cat}図鑑</div>
              <div className="space-y-3">
                {ZUKAN.filter((z) => z.cat === cat).map((z) => (
                  <Card key={z.name} className="!p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-sm">{z.name}</span>
                      <Pill color={C.amber}>{z.tag}</Pill>
                    </div>
                    <div className="text-xs leading-relaxed" style={{ color: C.mut }}>{z.body}</div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </>)}
      </main>

      {/* ボトムタブ */}
      <nav className="fixed bottom-0 left-0 right-0 z-10" style={{ background: C.panel, borderTop: `1px solid ${C.line}` }}>
        <div className="max-w-md mx-auto flex" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className="flex-1 py-2.5 flex flex-col items-center gap-0.5">
              <span className="text-base" style={{ color: tab === t.id ? C.amber : C.mut }}>{t.icon}</span>
              <span className="text-[10px] font-semibold" style={{ color: tab === t.id ? C.amber : C.mut }}>{t.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </Shell>
  );
}
