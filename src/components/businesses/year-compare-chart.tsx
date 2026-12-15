"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatEUR } from "@/lib/money";

export type YearPoint = { month: string; now: number; before: number | null };

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const mlabel = (iso: string) => MONTHS[+iso.slice(5, 7) - 1];
const short = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} k` : `${Math.round(v)}`);

function Tip({ active, payload, labels }: { active?: boolean; payload?: { payload: YearPoint }[]; labels: [string, string] }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  return (
    <div className="chart-tip">
      <p className="mb-1 font-semibold">{mlabel(r.month)}</p>
      <p className="flex justify-between gap-4"><span>{labels[0]}</span><span className="tabular-nums">{formatEUR(r.now)}</span></p>
      {r.before != null && <p className="flex justify-between gap-4 text-muted"><span>{labels[1]}</span><span className="tabular-nums">{formatEUR(r.before)}</span></p>}
    </div>
  );
}

/** Beneficio mes a mes frente al mismo mes del año anterior (pantallas-a/043): azul con área y el año pasado discontinuo. */
export default function YearCompareChart({ data, labels }: { data: YearPoint[]; labels: [string, string] }) {
  const rows = data.map((d) => ({ ...d, a: d.now / 100, b: d.before == null ? null : d.before / 100 }));
  return (
    <div>
      <div className="h-56 w-full" role="img" aria-label={`Beneficio por mes: ${labels[0]} frente a ${labels[1]}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
            <XAxis dataKey="month" tickFormatter={mlabel} tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted)" interval="preserveStartEnd" minTickGap={12} />
            <YAxis tickFormatter={short} tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted)" width={40} tickCount={5} />
            <Tooltip content={<Tip labels={labels} />} cursor={{ stroke: "var(--muted)", strokeOpacity: 0.4 }} />
            <Area dataKey="b" name={labels[1]} type="monotone" stroke="var(--chart-profit)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="5 4" fill="none" dot={false} isAnimationActive={false} connectNulls />
            <Area dataKey="a" name={labels[0]} type="monotone" stroke="var(--chart-profit)" strokeWidth={2.5} fill="var(--chart-profit)" fillOpacity={0.12} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex justify-center gap-5 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-[var(--chart-profit)]" />{labels[0]}</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full border-t-2 border-dashed border-[var(--chart-profit)] opacity-60" />{labels[1]}</span>
      </div>
    </div>
  );
}
