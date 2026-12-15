"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { pointLabel } from "@/components/home/charts/format";

type Pt = { day: string; value: number | null };
const fmt = (n: number) => n.toLocaleString("es-ES");
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

function Tip({ active, payload, label }: { active?: boolean; payload?: { payload: Pt }[]; label: string }) {
  if (!active || !payload?.length || payload[0].payload.value == null) return null;
  const p = payload[0].payload;
  return <div className="chart-tip"><p className="mb-1 font-semibold">{pointLabel(p.day, "day")}</p><p className="flex justify-between gap-4"><span>{label}</span><span className="tabular-nums">{fmt(p.value!)}</span></p></div>;
}

/** Una serie diaria, con el mismo estilo que el Resumen financiero (área suave o barras, color de «ingresos»). */
export default function SocialChart({ data, label, kind = "area", bare = false }: { data: Pt[]; label: string; kind?: "area" | "bar"; bare?: boolean }) {
  // «bare» (cifra de seguidores, maqueta 063): sin ejes ni rejilla, área con degradado y punto al final.
  if (bare) {
    const last = [...data].reverse().find((d) => d.value != null);
    return (
      <div className="h-44 w-full md:h-56" role="img" aria-label={`${label} por día`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 4, bottom: 4 }}>
            <defs><linearGradient id="soc-hero" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-profit)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-profit)" stopOpacity={0} /></linearGradient></defs>
            <XAxis dataKey="day" hide /><YAxis hide domain={["dataMin", "dataMax"]} />
            <Tooltip content={<Tip label={label} />} cursor={{ stroke: "var(--muted)", strokeOpacity: 0.4 }} />
            <Area dataKey="value" type="monotone" stroke="var(--chart-profit)" strokeWidth={2.5} fill="url(#soc-hero)" fillOpacity={1} connectNulls isAnimationActive={false}
              dot={(p: { cx?: number; cy?: number; payload?: Pt; index?: number }) => p.payload?.day === last?.day && p.cx != null && p.cy != null
                ? <circle key="end" cx={p.cx} cy={p.cy} r={5} fill="#fff" stroke="var(--chart-profit)" strokeWidth={2.5} /> : <g key={p.index} />} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  }
  const common = { data, margin: { top: 8, right: 8, left: 0, bottom: 0 } };
  const axes = [
    <CartesianGrid key="g" vertical={false} stroke="var(--border)" strokeDasharray="2 4" />,
    <XAxis key="x" dataKey="day" tickFormatter={(v: string) => pointLabel(v, "day")} tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted)" interval="preserveStartEnd" minTickGap={16} />,
    <YAxis key="y" tickFormatter={short} tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted)" width={40} tickCount={4} domain={kind === "area" ? ["auto", "auto"] : [0, "auto"]} />,
    <Tooltip key="t" content={<Tip label={label} />} cursor={kind === "area" ? { stroke: "var(--muted)", strokeOpacity: 0.4 } : { fill: "var(--surface-2)" }} />,
  ];
  return (
    <div className="h-48 w-full" role="img" aria-label={`${label} por día`}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === "area" ? (
          <AreaChart {...common}>
            {axes}
            <Area dataKey="value" type="monotone" stroke="var(--chart-income)" strokeWidth={2.5} fill="var(--chart-income-area)" fillOpacity={1} dot={false} connectNulls isAnimationActive={false} />
          </AreaChart>
        ) : (
          <BarChart {...common}>{axes}<Bar dataKey="value" fill="var(--chart-income)" radius={[6, 6, 0, 0]} isAnimationActive={false} /></BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
