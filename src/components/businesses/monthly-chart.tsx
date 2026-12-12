"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { monthLabel } from "@/lib/dates";
import { formatEUR } from "@/lib/money";

export type MonthPoint = { month: string; income: number; expense: number; profit: number };

/** Ingresos, gastos y beneficio por mes. */
export default function MonthlyChart({ data }: { data: MonthPoint[] }) {
  if (data.length === 0) return null;
  const rows = data.map((d) => ({ name: monthLabel(d.month), Ingresos: d.income / 100, Gastos: d.expense / 100, Beneficio: d.profit / 100 }));
  return (
    <div className="h-64 w-full" role="img" aria-label="Gráfico de ingresos, gastos y beneficio por mes">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
          <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted)" />
          <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted)" width={56} tickFormatter={(v: number) => `${v}€`} />
          <Tooltip
            formatter={(v) => formatEUR(Math.round(Number(v) * 100))}
            contentStyle={{ background: "var(--tip-bg)", border: "none", borderRadius: 10, fontSize: 12 }}
            labelStyle={{ color: "var(--tip-fg)", fontWeight: 600 }}
            itemStyle={{ color: "var(--tip-fg)" }}
            cursor={{ fill: "var(--fill)" }}
          />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, fontWeight: 500 }} />
          <Bar maxBarSize={44} dataKey="Ingresos" fill="var(--chart-income)" radius={[6, 6, 0, 0]} />
          <Bar maxBarSize={44} dataKey="Gastos" fill="var(--chart-expense)" radius={[6, 6, 0, 0]} />
          <Bar maxBarSize={44} dataKey="Beneficio" fill="var(--chart-profit)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
