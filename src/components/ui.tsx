"use client";
import type { ReactNode } from "react";

export const C = {
  bg: "#0D1420",
  panel: "#151F30",
  panel2: "#1B2740",
  line: "#26344E",
  text: "#E8EDF5",
  mut: "#8A97AB",
  up: "#F04A3E",     // 陽線(日本式=赤)
  down: "#2F9E9B",   // 陰線(日本式=青緑)
  amber: "#F5B841",
};

export function Card({ children, className = "", onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={`rounded-xl p-4 ${onClick ? "cursor-pointer active:opacity-80" : ""} ${className}`}
      style={{ background: C.panel, border: `1px solid ${C.line}` }}
    >
      {children}
    </div>
  );
}

export function Pill({ children, color = C.mut }: { children: ReactNode; color?: string }) {
  return (
    <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: color + "22", color }}>
      {children}
    </span>
  );
}

export const inputStyle = {
  background: C.panel2,
  border: `1px solid ${C.line}`,
  color: C.text,
} as const;

export function fmtPrice(v: number, ccy: string) {
  const sym = ccy === "円" ? "¥" : "$";
  return sym + v.toLocaleString(undefined, { maximumFractionDigits: v > 1000 ? 0 : 2 });
}
