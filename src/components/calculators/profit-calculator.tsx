"use client";

import { useState } from "react";
import { bpToField, channelById, formatPercent, parseMoney, parsePercent, toQuery } from "@/lib/calculators/common";
import { computeProfit } from "@/lib/calculators/profit";
import { formatEUR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ChannelPicker, NumField, ResultActions, Row, useUrlSync } from "./fields";

export type ProfitValues = { p: string; c: string; e: string; m: string; a: string; canal: string; pct: string; fijo: string; meta: string };

/** «¿Cuánto ganas de verdad por cada venta?». Los valores iniciales llegan de la URL (resultado compartido). */
export function ProfitCalculator({ initial }: { initial: ProfitValues }) {
  const [v, setV] = useState<ProfitValues>(initial);
  const set = (k: keyof ProfitValues) => (x: string) => setV((o) => ({ ...o, [k]: x }));
  const ch = channelById(v.canal) ?? channelById("vinted")!;
  const custom = ch.id === "otro";
  const n = {
    price: parseMoney(v.p), cost: parseMoney(v.c), ship: parseMoney(v.e), pack: parseMoney(v.m), ads: parseMoney(v.a), goal: parseMoney(v.meta),
    pct: custom ? parsePercent(v.pct, 5000) : ch.percent_bp, fixed: custom ? parseMoney(v.fijo, 10000) : ch.fixed_cents,
  };
  const valid = Object.values(n).every((x) => x !== null);
  const r = valid ? computeProfit({ priceCents: n.price!, costCents: n.cost!, shippingCents: n.ship!, packagingCents: n.pack!, adsCents: n.ads!, feePercentBp: n.pct!, feeFixedCents: n.fixed!, goalCents: n.goal! }) : null;
  const query = toQuery({ ...v, canal: ch.id, pct: custom ? v.pct : "", fijo: custom ? v.fijo : "" });
  useUrlSync(query);
  const has = !!r && n.price! > 0;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-start">
      <form className="flex flex-col gap-5 rounded-[1.5rem] border border-border bg-surface p-5 md:p-7" onSubmit={(e) => e.preventDefault()} aria-label="Datos de la venta">
        <div className="grid gap-4 sm:grid-cols-2">
          <NumField id="p" label="Precio de venta" unit="€" value={v.p} onChange={set("p")} invalid={n.price === null} hint="Lo que paga quien compra por el producto." />
          <NumField id="c" label="Lo que te cuesta" unit="€" value={v.c} onChange={set("c")} invalid={n.cost === null} hint="Producto o materiales de una unidad." />
        </div>
        <ChannelPicker value={ch.id} onChange={(id) => setV((o) => ({ ...o, canal: id, pct: id === "otro" ? o.pct || bpToField(ch.percent_bp) : o.pct }))} />
        {custom && (
          <div className="grid gap-4 sm:grid-cols-2">
            <NumField id="pct" label="Comisión" unit="%" value={v.pct} onChange={set("pct")} invalid={n.pct === null} />
            <NumField id="fijo" label="Más un fijo por venta" unit="€" value={v.fijo} onChange={set("fijo")} invalid={n.fixed === null} />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <NumField id="e" label="Envío que pagas tú" unit="€" value={v.e} onChange={set("e")} invalid={n.ship === null} />
          <NumField id="m" label="Embalaje" unit="€" value={v.m} onChange={set("m")} invalid={n.pack === null} />
          <NumField id="a" label="Anuncios por venta" unit="€" value={v.a} onChange={set("a")} invalid={n.ads === null} />
        </div>
        <NumField id="meta" label="¿Cuánto quieres ganar al mes?" unit="€" value={v.meta} onChange={set("meta")} invalid={n.goal === null} placeholder="500" />
      </form>

      <section className="rounded-[1.5rem] border border-border bg-surface p-5 md:sticky md:top-24 md:p-7" aria-live="polite" aria-labelledby="res-t">
        <h2 id="res-t" className="text-sm font-medium text-muted">Ganas por cada venta</h2>
        <p className={cn("mt-1 font-display text-[3rem] leading-none tabular-nums", has && r!.profitCents < 0 && "text-bad")}>{has ? formatEUR(r!.profitCents) : "—"}</p>
        <p className="mt-2 text-muted">{has && r!.marginBp !== null ? `Margen del ${formatPercent(r!.marginBp)} sobre el precio.` : "Pon el precio para empezar."}</p>
        {has && (
          <>
            <dl className="ruled mt-5">
              <Row label="Precio" value={formatEUR(n.price!)} />
              <Row label="Coste" value={`−${formatEUR(n.cost!)}`} />
              <Row label={`Comisión de ${ch.label}`} value={r!.feeCents ? `−${formatEUR(r!.feeCents)}` : "0 €"} />
              {n.ship! > 0 && <Row label="Envío" value={`−${formatEUR(n.ship!)}`} />}
              {n.pack! > 0 && <Row label="Embalaje" value={`−${formatEUR(n.pack!)}`} />}
              {n.ads! > 0 && <Row label="Anuncios" value={`−${formatEUR(n.ads!)}`} />}
              <Row label="Te queda" value={formatEUR(r!.profitCents)} strong tone={r!.profitCents >= 0 ? "good" : "bad"} />
            </dl>
            <p className="mt-4 rounded-xl bg-fill p-3">
              {r!.profitCents <= 0 ? "Así pierdes dinero en cada venta: sube el precio o baja costes."
                : n.goal! > 0 ? <>Para ganar <strong className="num">{formatEUR(n.goal!)}</strong> al mes necesitas <strong className="num">{r!.salesForGoal!.toLocaleString("es-ES")}</strong> ventas (unas {Math.ceil(r!.salesForGoal! / 30).toLocaleString("es-ES")} al día).</>
                : "Pon cuánto quieres ganar al mes y te decimos cuántas ventas necesitas."}
            </p>
          </>
        )}
        <ResultActions campaign="calc-beneficio" path={`/calculadoras/beneficio${query ? `?${query}` : ""}`} shareTitle="¿Cuánto gano por venta?"
          shareText={has ? `Vendiendo a ${formatEUR(n.price!)} en ${ch.label} me quedan ${formatEUR(r!.profitCents)} por venta.` : "Calcula cuánto ganas de verdad por cada venta."} />
      </section>
    </div>
  );
}
