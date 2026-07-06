"use client";
import { C } from "./ui";

export default function Gauge({ score }: { score: number }) {
  const angle = -90 + ((score + 100) / 200) * 180;
  const label = score >= 40 ? "買い寄り" : score <= -40 ? "売り寄り" : "中立";
  const lcol = score >= 40 ? C.up : score <= -40 ? C.down : C.mut;
  const p = (a: number, r: number) => [100 + r * Math.cos((a * Math.PI) / 180), 100 + r * Math.sin((a * Math.PI) / 180)];
  const arc = (a1: number, a2: number, color: string) => {
    const [x1, y1] = p(a1, 78);
    const [x2, y2] = p(a2, 78);
    return <path d={`M ${x1} ${y1} A 78 78 0 0 1 ${x2} ${y2}`} stroke={color} strokeWidth="11" fill="none" strokeLinecap="round" />;
  };
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 112" className="w-64">
        {arc(-180, -122, C.down)}
        {arc(-118, -62, "#3A465C")}
        {arc(-58, 0, C.up)}
        {[-180, -135, -90, -45, 0].map((a) => {
          const [x, y] = p(a, 62);
          return <circle key={a} cx={x} cy={y} r="1.6" fill={C.mut} />;
        })}
        <g transform={`rotate(${angle} 100 100)`}>
          <line x1="100" y1="100" x2="100" y2="34" stroke={C.amber} strokeWidth="3.2" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="100" r="7" fill={C.amber} />
        <text x="18" y="108" fill={C.down} fontSize="10" fontWeight="700">売り -100</text>
        <text x="146" y="108" fill={C.up} fontSize="10" fontWeight="700">+100 買い</text>
      </svg>
      <div className="font-mono text-3xl font-bold -mt-2" style={{ color: lcol }}>
        {score > 0 ? "+" : ""}{score}
      </div>
      <div className="text-xs tracking-widest mt-0.5" style={{ color: lcol }}>{label}</div>
    </div>
  );
}
