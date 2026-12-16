"use client";

import { useState } from "react";
import { bpToField, channelById, formatPercent, parseMoney, parsePercent, toQuery } from "@/lib/calculators/common";
import { priceFor } from "@/lib/calculators/price";
import { formatEUR } from "@/lib/money";
import { ChannelPicker, Chips, NumField, ResultActions, Row, useUrlSync } from "./fields";

export type PriceValues = { c: string; e: string; m: string; a: string; canal: string; pct: string; fijo: string; modo: string; margen: string; gana: string };

/** «¿A cuánto vendo?»: coste + margen objetivo, con la comisión del canal. */
export function PriceCalculator({ initial }: { initial: PriceValues }) {
  const [v, setV] = useState<PriceValues>(initial);
  const set = (k: keyof PriceValues) => (x: string) => setV((o) => ({ ...o, [k]: x }));
  const ch = channelById(v.canal) ?? channelById("vinted")!;
  const custom = ch.id === "otro";
  const mode = v.modo === "euros" ? "profit" : "margin";
  const n = {
    cost: parseMoney(v.c), ship: parseMoney(v.e), pack: parseMoney(v.m), ads: parseMoney(v.a),
    pct: custom ? parsePercent(v.pct, 5000) : ch.percent_bp, fixed: custom ? parseMoney(v.fijo, 10000) : ch.fixed_cents,
    margin: parsePercent(v.margen, 9500), profit: parseMoney(v.gana),
  };
  const valid = Object.values(n).every((x) => x !== null);
  const r = valid ? priceFor({ costCents: n.cost!, shippingCents: n.ship!, packagingCents: n.pack!, adsCents: n.ads!, feePercentBp: n.pct!, feeFixedCents: n.fixed!, mode, marginBp: n.margin!, profitCents: n.profit! }) : null;
  const query = toQuery({ ...v, canal: ch.id, pct: custom ? v.pct : "", fijo: custom ? v.fijo : "", margen: mode === "margin" ? v.margen : "", gana: mode === "profit" ? v.gana : "", modo: mode === "profit" ? "euros" : "" });
  useUrlSync(query);
  const empty = !n.cost && !n.ship && !n.pack && !n.ads;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-start">
      <form className="flex flex-col gap-5 rounded-[1.5rem] border border-border bg-surface p-5 md:p-7" onSubmit={(e) => e.preventDefault()} aria-label="Costes y objetivo">
        <div className="grid gap-4 sm:grid-cols-2">
          <NumField id="c" label="Lo que te cuesta" unit="€" value={v.c} onChange={set("c")} invalid={n.cost === null} hint="Producto o materiales de una unidad." />
          <NumField id="e" label="Envío que pagas tú" unit="€" value={v.e} onChange={set("e")} invalid={n.ship === null} />
          <NumField id="m" label="Embalaje" unit="€" value={v.m} onChange={set("m")} invalid={n.pack === null} />
          <NumField id="a" label="Anuncios por venta" unit="€" value={v.a} onChange={set("a")} invalid={n.ads === null} />
        </div>
        <ChannelPicker value={ch.id} onChange={(id) => setV((o) => ({ ...o, canal: id, pct: id === "otro" ? o.pct || bpToField(ch.percent_bp) : o.pct }))} />
        {custom && (
          <div className="grid gap-4 sm:grid-cols-2">
            <NumField id="pct" label="Comisión" unit="%" value={v.pct} onChange={set("pct")} invalid={n.pct === null} />
            <NumField id="fijo" label="Más un fijo por venta" unit="€" value={v.fijo} onChange={set("fijo")} invalid={n.fixed === null} />
          </div>
        )}
        <Chips label="¿Qué quieres ganar?" name="modo" value={mode === "profit" ? "euros" : "margen"} options={[{ id: "margen", label: "Un margen (%)" }, { id: "euros", label: "Unos euros por venta" }]} onChange={(x) => set("modo")(x === "euros" ? "euros" : "")} />
        {mode === "margin"
          ? <NumField id="margen" label="Margen sobre el precio" unit="%" value={v.margen} onChange={set("margen")} invalid={n.margin === null} placeholder="30" hint="El 30 % es un punto de partida habitual; en artesanía y productos propios suele ser más." />
          : <NumField id="gana" label="Ganar por cada venta" unit="€" value={v.gana} onChange={set("gana")} invalid={n.profit === null} placeholder="5" />}
      </form>

      <section className="rounded-[1.5rem] border border-border bg-surface p-5 md:sticky md:top-24 md:p-7" aria-live="polite" aria-labelledby="res-t">
        <h2 id="res-t" className="text-sm font-medium text-muted">Vende como mínimo a</h2>
        <p className="mt-1 font-display text-[3rem] leading-none tabular-nums">{r?.ok && !empty ? formatEUR(r.priceCents) : "—"}</p>
        <p className="mt-2 text-muted">{empty ? "Pon lo que te cuesta para empezar." : r && !r.ok ? r.error : r?.ok ? <>Redondeado: <strong className="num text-foreground">{formatEUR(r.niceCents)}</strong></> : "Revisa las cifras marcadas."}</p>
        {r?.ok && !empty && (
          <dl className="ruled mt-5">
            <Row label="Precio" value={formatEUR(r.priceCents)} />
            <Row label="Costes" value={`−${formatEUR(n.cost! + n.ship! + n.pack! + n.ads!)}`} />
            <Row label={`Comisión de ${ch.label}`} value={r.feeCents ? `−${formatEUR(r.feeCents)}` : "0 €"} />
            <Row label={`Te queda (${formatPercent(r.marginBp)})`} value={formatEUR(r.profitCents)} strong tone="good" />
          </dl>
        )}
        <ResultActions campaign="calc-precio" path={`/calculadoras/precio${query ? `?${query}` : ""}`} shareTitle="¿A cuánto vendo?"
          shareText={r?.ok && !empty ? `Para mi margen en ${ch.label}, tengo que vender a ${formatEUR(r.priceCents)} como mínimo.` : "Calcula a cuánto vender con tus costes y comisiones."} />
      </section>
    </div>
  );
}
