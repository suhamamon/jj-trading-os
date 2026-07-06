"use client";
import type { Candle } from "@/lib/types";
import { sma } from "@/lib/indicators";
import { C } from "./ui";

export default function CandleChart({ candles, h = 190 }: { candles: Candle[]; h?: number }) {
  const cs = candles.slice(-60);
  if (cs.length < 2) return null;
  const s25 = sma(candles, 25).slice(-60);
  const w = 340, pad = 6;
  const hi = Math.max(...cs.map((c) => c.h));
  const lo = Math.min(...cs.map((c) => c.l));
  const span = hi - lo || 1;
  const y = (v: number) => pad + ((hi - v) / span) * (h - pad * 2);
  const bw = (w - 10) / cs.length;
  const maPts = s25
    .map((v, i) => (v == null ? null : `${5 + i * bw + bw / 2},${y(v)}`))
    .filter(Boolean)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ background: C.panel2, borderRadius: 12 }}>
      {[0.25, 0.5, 0.75].map((t) => (
        <line key={t} x1="0" x2={w} y1={h * t} y2={h * t} stroke={C.line} strokeWidth="0.6" />
      ))}
      {cs.map((c, i) => {
        const x = 5 + i * bw + bw / 2;
        const up = c.c >= c.o;
        const col = up ? C.up : C.down;
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={col} strokeWidth="1" />
            <rect
              x={x - bw * 0.32}
              width={bw * 0.64}
              y={y(Math.max(c.o, c.c))}
              height={Math.max(1.5, Math.abs(y(c.o) - y(c.c)))}
              fill={up ? C.up : C.panel2}
              stroke={col}
              strokeWidth="1"
            />
          </g>
        );
      })}
      {maPts && <polyline points={maPts} fill="none" stroke={C.amber} strokeWidth="1.4" opacity="0.85" />}
    </svg>
  );
}
