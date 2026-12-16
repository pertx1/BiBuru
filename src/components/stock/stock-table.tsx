"use client";

import { AlertTriangle, Calculator, CheckCircle2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addDesign, addModel, removeDesign, removeModel } from "@/app/(app)/negocios/actions-production";
import { adjustStock, deleteStockItem, previewStockRecalc, runStockRecalc, saveStockItem, setStockMin } from "@/app/(app)/negocios/stock-actions";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { Paywall } from "@/components/billing/paywall";
import type { PaidFeature } from "@/lib/billing/plans";
import { formatDate } from "@/lib/dates";
import { garmentLabel } from "@/lib/production/stock";
import { DEFAULT_SIZES, sizeRank } from "@/lib/production/text";
import { shortages, type StockLine } from "@/lib/stock/shortage";
import type { RecalcPreview } from "@/lib/stock/service";
import { cn } from "@/lib/utils";
import { QuickAdjust, STATE_LABEL, stockState } from "./quick-adjust";

type Item = { id: string; name: string; variant: string; product_id: string | null; match_color: string | null; match_size: string | null; quantity: number; min_quantity: number };
type Move = { id: string; label: string; kind: string; delta: number; reason: string | null; moved_on: string; order_id: string | null };
type CatalogInfo = { models: string[]; designs: { name: string; kind: "standalone" | "paired" }[] };

const lack = (l: StockLine) => (l.missing > 0 ? `faltan ${l.missing}` : "a 0");
const VARIANT_LABEL: Record<string, string> = { UNICO: "Único", BLANCO: "Blanco", NEGRO: "Negro" };
const STATE_CLASS = { out: "stk-out", low: "stk-low", ok: "" } as const;
/** «Pedir ya» enseña los más urgentes y el resto al pulsar, para que la matriz quede a la vista. */
const PREVIEW = 3;

/** Leyenda de colores de la matriz (072); el estado también va en el nombre accesible de cada casilla. */
function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted" aria-label="Leyenda">
      {(["out", "low", "ok"] as const).map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn("stk-dot size-3 rounded", STATE_CLASS[k])} aria-hidden />{STATE_LABEL[k]}</li>)}
    </ul>
  );
}

/**
 * Stock del negocio (pantallas-b/072, 073 y 075): «Pedir ya», prendas como matriz modelo × talla coloreada por estado,
 * DTF igual, materiales/productos y los últimos movimientos. Tocar una casilla abre el ajuste rápido (contador, saltos y
 * motivo) con la cuenta «tienes − reservadas = libres» y su historial, sin salir de la pantalla.
 * El número es lo disponible: lo que tienes (ya descontados los pedidos nuevos) − lo que reservan los pedidos anteriores sin vincular.
 */
export function StockTable({ businessId, lines, items, production, catalog, products, moves, taskByKey }: {
  businessId: string; lines: StockLine[]; items: Item[]; production: boolean; catalog: CatalogInfo | null;
  products: { id: string; name: string }[]; moves: Move[]; taskByKey: Record<string, string>;
}) {
  const router = useRouter();
  const [upgrade, setUpgrade] = useState<PaidFeature | null>(null);
  const toast = useToast();
  const [busy, start] = useTransition();
  const [target, setTarget] = useState<StockLine | null>(null);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [recalcOpen, setRecalcOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const missing = shortages(lines);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; upgrade?: PaidFeature }>, done: () => void, msg?: string) => start(async () => {
    const r = await fn();
    setUpgrade(r.ok ? null : r.upgrade ?? null);
    if (!r.ok) return setError(r.error ?? "Error");
    setError(null); done(); if (msg) toast({ message: msg }); router.refresh();
  });

  const shirts = lines.filter((l) => l.group === "prendas");
  const dtfs = lines.filter((l) => l.group === "dtf");
  const generic = lines.filter((l) => l.group === "articulos");
  const models = [...new Set(shirts.map((l) => l.key.split("|")[1]))];
  // Solo las tallas que tienen alguna casilla: una columna entera de «–» (XXL sin modelos) solo estorba.
  const sizes = [...new Set([...DEFAULT_SIZES, ...shirts.map((l) => l.key.split("|")[2])])].sort((a, b) => sizeRank(a) - sizeRank(b))
    .filter((size) => shirts.some((l) => l.key.split("|")[2] === size));
  const designs = [...new Set(dtfs.map((l) => l.key.split("|")[1]))];
  const variants = ["UNICO", "BLANCO", "NEGRO"].filter((v) => dtfs.some((l) => l.key.endsWith(`|${v}`)));
  const tile = (l: StockLine | undefined) => {
    if (!l) return <span className="flex min-h-11 items-center justify-center text-muted md:min-h-10" aria-hidden>–</span>;
    const st = stockState(l);
    return (
      <button type="button" onClick={() => setTarget(l)}
        className={cn("stk-cell num flex min-h-11 w-full min-w-9 items-center justify-center rounded-[0.75rem] text-base font-semibold transition-transform active:scale-95 md:min-h-10", STATE_CLASS[st], target?.key === l.key && "ring-2 ring-ring")}
        aria-label={`${l.label}: ${l.available} libres, ${STATE_LABEL[st].toLowerCase()}`}>{l.available}</button>
    );
  };
  const matrix = (rows: string[], cols: string[], colLabel: (c: string) => string, rowLabel: (r: string) => string, find: (r: string, c: string) => StockLine | undefined, corner: string) => (
    <div className="overflow-x-auto">
      <table className="w-full max-w-2xl border-separate border-spacing-1 text-sm">
        <thead><tr className="text-xs text-muted"><th className="sr-only">{corner}</th>{cols.map((c) => <th key={c} scope="col" className="px-0.5 pb-1 text-center font-medium">{colLabel(c)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="max-w-[7.5rem] pr-1 text-left text-[13px] font-semibold leading-tight sm:max-w-none sm:text-sm">{rowLabel(r)}</th>
              {cols.map((c) => <td key={c} className="p-0">{tile(find(r, c))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {lines.length === 0 ? null : missing.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4"><CheckCircle2 className="size-5 text-good" aria-hidden /><div><p className="font-semibold text-good">Todo en orden</p><p className="text-xs text-muted">No falta nada: todo está por encima de 0 y de su mínimo.</p></div></div>
      ) : (
        <section className="rounded-2xl border border-border bg-surface p-4" data-tour="stock-reorder">
          <h2 className="flex items-center gap-2 font-display text-lg text-bad"><AlertTriangle className="size-4" aria-hidden /> Pedir ya <span className="num ml-auto text-sm font-semibold">{missing.length}</span></h2>
          <p className="mb-2 text-xs text-muted">Cada uno tiene su tarea «Pedir …» para hoy; se completa sola cuando hay stock.</p>
          <ul className="divide-y divide-border">
            {(showAll ? missing : missing.slice(0, PREVIEW)).map((l) => (
              <li key={l.key} className="flex min-h-12 items-center gap-2 py-1.5 text-sm">
                <span className={cn("stk-dot size-2.5 shrink-0 rounded-full", STATE_CLASS[stockState(l)])} aria-hidden />
                {/* Nombre entero y, debajo, por qué falta (antes el nombre se cortaba entre columnas). */}
                <button type="button" onClick={() => setTarget(l)} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center text-left md:min-h-9">
                  <span className="font-medium leading-snug">{l.label}</span>
                  {(l.reserved > 0 || l.min > 0) && <span className="text-xs tabular-nums text-muted">{[l.reserved > 0 ? `${l.reserved} ${l.reserved === 1 ? "reservada" : "reservadas"}` : null, l.min ? `mín. ${l.min}` : null].filter(Boolean).join(" · ")}</span>}
                </button>
                <span className="num shrink-0 text-right font-semibold text-bad">{lack(l)}</span>
                {taskByKey[l.key] && <Link href={`/tareas/${taskByKey[l.key]}`} className="inline-flex min-h-11 shrink-0 items-center px-1 text-xs font-medium text-[var(--accent-text)]">Tarea</Link>}
              </li>
            ))}
          </ul>
          {missing.length > PREVIEW && (
            <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--accent-text)] md:min-h-9">
              {showAll ? "Ver menos" : `Ver los ${missing.length}`}
            </button>
          )}
        </section>
      )}

      {production && (
        <section className="flex flex-col gap-2" aria-label="Prendas por talla">
          <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
            <p className="mb-1 flex items-baseline justify-between gap-2 px-1 text-sm font-semibold">Prendas <span className="num text-xs font-normal text-muted">{shirts.reduce((s, l) => s + l.available, 0)} libres</span></p>
            {models.length === 0 ? <p className="px-1 text-sm text-muted">Aún no hay modelos. Pulsa «Catálogo» para añadir «Blanca», «Negra»…</p>
              : matrix(models, sizes, (s) => s, (m) => garmentLabel(m), (m, size) => shirts.find((l) => l.key === `tshirt|${m}|${size}`), "Modelo")}
          </div>
          <Legend />
        </section>
      )}

      {production && (
        <section className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
          <p className="mb-1 flex items-baseline justify-between gap-2 px-1 text-sm font-semibold">DTF <span className="num text-xs font-normal text-muted">{dtfs.reduce((s, l) => s + l.available, 0)} libres</span></p>
          {designs.length === 0 ? <p className="px-1 text-sm text-muted">Sin diseños. Añádelos en «Catálogo».</p>
            : matrix(designs, variants, (v) => VARIANT_LABEL[v], (d) => d, (d, v) => dtfs.find((l) => l.key === `dtf|${d}|${v}`), "Diseño")}
        </section>
      )}

      <section className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="mb-1 text-sm font-semibold">Materiales y productos</h2>
        {generic.length === 0 ? (
          <p className="text-sm text-muted">{production ? "Bolsas, etiquetas, productos terminados… lo que quieras controlar además de prendas y DTF." : "Añade lo que quieras controlar: productos por talla y color, materiales…"} Luego, en cada pedido, elige el artículo y se descontará solo.</p>
        ) : (
          <ul className="divide-y divide-border">
            {generic.map((l) => {
              const st = stockState(l);
              return (
                <li key={l.key}>
                  <button type="button" onClick={() => setTarget(l)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{l.label}</span>
                      <span className="block text-xs tabular-nums text-muted">{l.base} tienes{l.reserved ? ` − ${l.reserved} reservadas` : ""}{l.min ? ` · mín. ${l.min}` : ""}</span>
                    </span>
                    <span className={cn("stk-cell num flex min-h-10 min-w-12 items-center justify-center rounded-[0.75rem] px-2 text-base font-semibold", STATE_CLASS[st])} aria-label={`${l.available} libres, ${STATE_LABEL[st].toLowerCase()}`}>{l.available}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        {production && <Button variant="secondary" onClick={() => setCatalogOpen(true)}>Catálogo</Button>}
        <Button variant="secondary" onClick={() => setEditing("new")}><Plus className="size-4" aria-hidden /> Añadir artículo</Button>
        <Button variant="secondary" onClick={() => setRecalcOpen(true)}><Calculator className="size-4" aria-hidden /> Recalcular desde pedidos</Button>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="mb-1 text-sm font-semibold">Últimos movimientos</h2>
        {moves.length === 0 ? <p className="text-sm text-muted">Aún no hay movimientos.</p> : (
          <ul className="divide-y divide-border text-sm">
            {moves.map((m) => (
              <li key={m.id} className="flex min-h-12 items-center gap-3 py-1.5">
                <span className={cn("num w-12 shrink-0 font-semibold", m.delta > 0 ? "text-good" : "text-bad")}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                <span className="min-w-0 flex-1 truncate">{m.label}{m.reason ? <span className="text-muted"> · {m.reason}</span> : null}</span>
                {m.order_id && <Link href={`/negocios/${businessId}/pedidos?abrir=${m.order_id}`} className="inline-flex min-h-11 shrink-0 items-center text-xs font-medium text-[var(--accent-text)] md:min-h-9">Ver pedido</Link>}
                <span className="num w-20 shrink-0 text-right text-xs text-muted">{formatDate(m.moved_on)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={!!target} onClose={() => { setTarget(null); setError(null); }} title="Ajustar">
        {target && <QuickAdjust key={target.key} businessId={businessId} line={target} busy={busy} error={error} taskId={taskByKey[target.key]}
          onAdjust={(mode, amount, reason) => run(() => adjustStock({ businessId, key: target.key, label: target.label, mode, amount, reason }), () => setTarget(null), "Stock guardado")}
          onMin={(min) => run(() => setStockMin({ businessId, key: target.key, min }), () => setTarget(null), "Mínimo guardado")}
          onEdit={target.key.startsWith("item|") ? () => { const it = items.find((i) => `item|${i.id}` === target.key); setTarget(null); if (it) setEditing(it); } : undefined} />}
      </Sheet>

      <Sheet open={editing !== null} onClose={() => { setEditing(null); setError(null); }} title={editing === "new" ? "Nuevo artículo" : "Editar artículo"}>
        {editing !== null && (
          <form className="grid grid-cols-2 gap-3" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const s = (k: string) => String(fd.get(k) ?? "");
            run(() => saveStockItem({
              id: editing === "new" ? undefined : editing.id, businessId, name: s("name"), variant: s("variant"),
              productId: s("product") || null, matchColor: s("color"), matchSize: s("size"),
              quantity: editing === "new" ? Number(s("quantity") || 0) : undefined, min: Number(s("min") || 0),
            }), () => setEditing(null), "Artículo guardado");
          }}>
            <Field label="Nombre" htmlFor="si-name" className="col-span-2"><Input id="si-name" name="name" required maxLength={80} defaultValue={editing === "new" ? "" : editing.name} placeholder="Sudadera gris, Bolsas de envío…" /></Field>
            <Field label="Variante (opcional)" htmlFor="si-var" className="col-span-2"><Input id="si-var" name="variant" maxLength={60} defaultValue={editing === "new" ? "" : editing.variant} placeholder="M, 10×15, Azul…" /></Field>
            {editing === "new" && <Field label="Tienes ahora" htmlFor="si-q"><Input id="si-q" name="quantity" inputMode="numeric" defaultValue="0" /></Field>}
            <Field label="Mínimo" htmlFor="si-min" className={editing === "new" ? "" : "col-span-2"}><Input id="si-min" name="min" inputMode="numeric" defaultValue={editing === "new" ? "0" : String(editing.min_quantity)} /></Field>
            <fieldset className="col-span-2 grid grid-cols-2 gap-3 rounded-lg bg-fill p-3">
              <legend className="px-1 text-xs text-muted">Reconocerlo solo en los pedidos (opcional)</legend>
              <Field label="Producto del catálogo" htmlFor="si-prod" className="col-span-2">
                <Select id="si-prod" name="product" defaultValue={editing === "new" ? "" : editing.product_id ?? ""}>
                  <option value="">Por nombre (igual que en el pedido)</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </Field>
              <Field label="Solo color" htmlFor="si-color"><Input id="si-color" name="color" maxLength={40} defaultValue={editing === "new" ? "" : editing.match_color ?? ""} placeholder="Negra" /></Field>
              <Field label="Solo talla" htmlFor="si-size"><Input id="si-size" name="size" maxLength={20} defaultValue={editing === "new" ? "" : editing.match_size ?? ""} placeholder="M" /></Field>
              <p className="col-span-2 text-xs text-muted">Si una línea de pedido coincide, se vincula sola y descuenta este artículo. También puedes elegirlo a mano en el pedido.</p>
            </fieldset>
            {error && (upgrade ? <Paywall feature={upgrade} reason={error} className="col-span-2" /> : <p role="alert" className="col-span-2 text-sm text-danger">{error}</p>)}
            {editing !== "new" && <Button type="button" variant="secondary" disabled={busy} onClick={() => { if (confirm("¿Borrar este artículo? Sus movimientos se conservan.")) run(() => deleteStockItem(editing.id, businessId), () => setEditing(null), "Artículo borrado"); }}><Trash2 className="size-4" aria-hidden /> Borrar</Button>}
            <Button type="submit" disabled={busy} className={editing === "new" ? "col-span-2" : ""}>Guardar</Button>
          </form>
        )}
      </Sheet>

      {production && catalog && (
        <Sheet open={catalogOpen} onClose={() => setCatalogOpen(false)} title="Catálogo de producción">
          <div className="flex flex-col gap-5">
            <section><h3 className="mb-2 text-sm font-semibold">Modelos de prenda</h3>
              <ul className="mb-2 flex flex-wrap gap-2">{catalog.models.map((m) => (
                <li key={m} className="flex items-center gap-1 rounded-full bg-fill py-0.5 pl-3 pr-1 text-sm">{m}
                  <button type="button" aria-label={`Quitar ${m}`} className="flex size-9 items-center justify-center text-muted hover:text-danger" onClick={() => run(() => removeModel(businessId, m), () => {})}><Trash2 className="size-4" aria-hidden /></button></li>))}</ul>
              <form className="flex gap-2" action={(fd) => { const n = String(fd.get("m") ?? "").trim(); if (n) run(() => addModel(businessId, n), () => {}); }}>
                <Input name="m" placeholder="Blanca, Negra, Sudadera negra…" maxLength={40} aria-label="Nuevo modelo" /><Button type="submit">Añadir</Button>
              </form>
              <p className="mt-1 text-xs text-muted">Se crea con las tallas S, M, L, XL y XXL.</p>
            </section>
            <section><h3 className="mb-2 text-sm font-semibold">Diseños DTF</h3>
              <ul className="mb-2 flex flex-wrap gap-2">{catalog.designs.map((d) => (
                <li key={d.name} className="flex items-center gap-1 rounded-full bg-fill py-0.5 pl-3 pr-1 text-sm">{d.name}<span className="text-xs text-muted">({d.kind === "standalone" ? "único" : "blanco/negro"})</span>
                  <button type="button" aria-label={`Quitar ${d.name}`} className="flex size-9 items-center justify-center text-muted hover:text-danger" onClick={() => run(() => removeDesign(businessId, d.name), () => {})}><Trash2 className="size-4" aria-hidden /></button></li>))}</ul>
              <form className="grid grid-cols-[1fr_auto] gap-2" action={(fd) => { const n = String(fd.get("d") ?? "").trim(); if (n) run(() => addDesign(businessId, n, fd.get("k") === "standalone" ? "standalone" : "paired"), () => {}); }}>
                <Input name="d" placeholder="Nombre del diseño" maxLength={60} aria-label="Nuevo diseño" /><Button type="submit">Añadir</Button>
                <Select name="k" defaultValue="paired" aria-label="Tipo de diseño"><option value="paired">Blanco y negro (según prenda)</option><option value="standalone">Único (no depende de la prenda)</option></Select>
              </form>
            </section>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </div>
        </Sheet>
      )}

      <Sheet open={recalcOpen} onClose={() => setRecalcOpen(false)} title="Recalcular desde pedidos">
        {recalcOpen && <RecalcPanel businessId={businessId} onDone={() => { setRecalcOpen(false); router.refresh(); }} />}
      </Sheet>
    </div>
  );
}

/** Los pedidos anteriores no descuentan solos: aquí se ve qué pasaría y se aplica si quieres (una sola vez). */
function RecalcPanel({ businessId, onDone }: { businessId: string; onDone: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<"pendientes" | "desde">("pendientes");
  const [from, setFrom] = useState("");
  const [preview, setPreview] = useState<RecalcPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const input = { businessId, mode, from: mode === "desde" ? from || null : null };
  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="text-muted">Los pedidos de antes del descuento automático no restan del stock. Si quieres que lo hagan, elige cuáles, mira la vista previa y pulsa «Aplicar». Cada pedido solo se descuenta una vez.</p>
      <fieldset className="flex flex-col gap-2">
        <label className="flex min-h-11 items-center gap-3"><input type="radio" name="rc" checked={mode === "pendientes"} onChange={() => { setMode("pendientes"); setPreview(null); }} className="size-5" /> Solo los pendientes («Sin hacer» y «Sin llegar»)</label>
        <label className="flex min-h-11 items-center gap-3"><input type="radio" name="rc" checked={mode === "desde"} onChange={() => { setMode("desde"); setPreview(null); }} className="size-5" /> Todos los no cancelados desde una fecha</label>
        {mode === "desde" && <Field label="Desde" htmlFor="rc-from"><Input id="rc-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreview(null); }} /></Field>}
      </fieldset>
      <Button variant="secondary" disabled={busy} onClick={() => start(async () => { const r = await previewStockRecalc(input); if (r.ok) { setPreview(r.preview); setError(null); } else setError(r.error); })}>Ver vista previa</Button>
      {preview && (
        <div className="flex flex-col gap-2">
          <p><strong>{preview.orders}</strong> {preview.orders === 1 ? "pedido" : "pedidos"} pasarían a descontar.{preview.unlinkedLines > 0 && <> {preview.unlinkedLines} {preview.unlinkedLines === 1 ? "línea no encaja" : "líneas no encajan"} con ningún artículo y no descontará{preview.unlinkedLines === 1 ? "" : "n"}.</>}</p>
          {preview.rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="text-left text-xs text-muted"><th className="py-1 font-medium">Artículo</th><th className="text-right font-medium">Tienes</th><th className="text-right font-medium">Resta</th><th className="text-right font-medium">Quedaría</th></tr></thead>
                <tbody>{preview.rows.map((r) => (
                  <tr key={r.key} className="border-t border-border"><td className="py-1.5">{r.label}</td><td className="text-right tabular-nums">{r.now}</td><td className="text-right tabular-nums text-bad">−{r.minus}</td><td className={cn("text-right font-semibold tabular-nums", r.after < 0 && "text-bad")}>{r.after}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
          <Button disabled={busy || preview.orders === 0} onClick={() => { if (confirm("¿Descontar estos pedidos del stock? Solo se hace una vez por pedido.")) start(async () => { const r = await runStockRecalc(input); if (r.ok) { toast({ message: `Hecho: ${r.orders ?? 0} pedidos descontados` }); onDone(); } else setError(r.error); }); }}>Aplicar</Button>
        </div>
      )}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
