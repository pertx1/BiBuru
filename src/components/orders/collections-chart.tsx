"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { eur, pointLabel } from "@/components/home/charts/format";
import { shortEuros } from "@/lib/home/finance";

type Row = { month: string; collected: number; pending: number };

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  return (
    <div className="chart-tip">
      <p className="mb-1 font-semibold">{pointLabel(r.month, "month")}</p>
      <p className="flex justify-between gap-4"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-income" />Cobrado</span><span className="tabular-nums">{eur(r.collected)}</span></p>
      <p className="flex justify-between gap-4"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-expense" />Pendiente</span><span className="tabular-nums">{eur(r.pending)}</span></p>
    </div>
  );
}

/** Cobrado (línea con área) frente a pendiente (gris discontinua) por mes: mismo estilo que el Resumen financiero. */
export default function CollectionsChart({ data }: { data: Row[] }) {
  const rows = data.map((d) => ({ ...d, c: d.collected / 100, p: d.pending / 100 }));
  return (
    <div>
      <div className="h-52 w-full" role="img" aria-label="Cobrado y pendiente por mes">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
            <XAxis dataKey="month" tickFormatter={(v: string) => pointLabel(v, "month")} tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted)" interval="preserveStartEnd" minTickGap={12} />
            <YAxis tickFormatter={shortEuros} tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted)" width={40} tickCount={5} />
            <Tooltip content={<Tip />} cursor={{ stroke: "var(--muted)", strokeOpacity: 0.4 }} />
            <Area dataKey="c" name="Cobrado" type="monotone" stroke="var(--chart-income)" strokeWidth={2.5} fill="var(--chart-income-area)" fillOpacity={1} dot={false} isAnimationActive={false} />
            <Area dataKey="p" name="Pendiente" type="monotone" stroke="var(--chart-expense)" strokeWidth={2} strokeDasharray="5 4" fill="none" dot={false} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex justify-center gap-5 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-income" />Cobrado</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-expense" />Pendiente</span>
      </div>
    </div>
  );
}
