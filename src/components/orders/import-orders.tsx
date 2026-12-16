"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { CheckCircle2, FileUp, TriangleAlert } from "lucide-react";
import { checkImported, importOrders } from "@/app/(app)/negocios/import-actions";
import { EmptyState } from "@/components/empty/empty-state";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderStatus } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import { parseCsv, toRecords } from "@/lib/orders/import/csv";
import { FIELDS, guessMapping, mappingError, parseGeneric, type FieldId, type Mapping } from "@/lib/orders/import/generic";
import { IMPORT_CHUNK, normalizeRef, orderTotal, type ImportOrder, type ParseResult } from "@/lib/orders/import/model";
import { isShopifyExport, parseShopify } from "@/lib/orders/import/shopify";

type Sheet = { name: string; headers: string[]; records: Record<string, string>[]; shopify: boolean };
type Step = "file" | "map" | "preview" | "running" | "done";
const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Vender › Importar pedidos: el CSV se lee aquí, en el navegador (no se sube el archivo). Pasos: archivo → (columnas, si no es
 * de Shopify) → vista previa con duplicados marcados → confirmar. Al servidor solo van los pedidos, de 200 en 200.
 */
export function ImportOrders({ businessId, businessName, backHref }: { businessId: string; businessName: string; backHref: string }) {
  const [step, setStep] = useState<Step>("file");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [defaultStatus, setDefaultStatus] = useState<OrderStatus>("enviado");
  const [defaultPaid, setDefaultPaid] = useState(true);
  const [channel, setChannel] = useState("");
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [dupes, setDupes] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, created: 0, skipped: 0 });
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (file.size > MAX_BYTES) { setError("El archivo pesa demasiado (máximo 15 MB). Divídelo en varios."); return; }
    const rows = parseCsv(await file.text());
    const { headers, records } = toRecords(rows);
    if (!headers.length || !records.length) { setError("El archivo está vacío o no es un CSV."); return; }
    const shopify = isShopifyExport(headers);
    const s = { name: file.name, headers, records, shopify };
    setSheet(s);
    if (shopify) { setChannel("Shopify"); await preview(parseShopify(records)); }
    else { setMapping(guessMapping(headers)); setStep("map"); }
  }

  async function preview(r: ParseResult) {
    setParsed(r);
    setError(null);
    const numbers = r.orders.map((o) => o.number);
    const found = new Set<string>();
    for (let i = 0; i < numbers.length; i += IMPORT_CHUNK) {
      const res = await checkImported({ businessId, numbers: numbers.slice(i, i + IMPORT_CHUNK) });
      if (!res.ok) { setError(res.error); return; }
      res.existing.forEach((n) => found.add(n));
    }
    setDupes(found);
    setStep("preview");
  }

  const fresh = useMemo(() => (parsed?.orders ?? []).filter((o) => !dupes.has(normalizeRef(o.number))), [parsed, dupes]);
  const totals = useMemo(() => fresh.reduce((t, o) => ({ total: t.total + (o.status === "cancelado" ? 0 : orderTotal(o)), paid: t.paid + o.paidCents }), { total: 0, paid: 0 }), [fresh]);

  async function run() {
    if (!channel.trim()) { setError("Pon el canal de estos pedidos (por ejemplo, «Shopify» o «Tienda web»)."); return; }
    setStep("running");
    setError(null);
    let created = 0, skipped = 0;
    for (let i = 0; i < fresh.length; i += IMPORT_CHUNK) {
      const res = await importOrders({ businessId, channel: channel.trim(), orders: fresh.slice(i, i + IMPORT_CHUNK) });
      if (!res.ok) { setError(`${res.error} Se han importado ${created} pedidos; puedes volver a subir el archivo: los ya importados se saltan.`); setStep("done"); setProgress({ done: i, created, skipped }); return; }
      created += res.created; skipped += res.skipped;
      setProgress({ done: Math.min(i + IMPORT_CHUNK, fresh.length), created, skipped });
    }
    setStep("done");
  }

  function reset() {
    setStep("file"); setSheet(null); setParsed(null); setDupes(new Set()); setError(null); setProgress({ done: 0, created: 0, skipped: 0 });
    if (fileRef.current) fileRef.current.value = "";
  }

  const errorBox = error && <p role="alert" className="rounded-xl border border-bad/40 bg-surface p-3 text-sm text-bad">{error}</p>;

  if (step === "file") {
    return (
      <div className="flex flex-col gap-4">
        <EmptyState size="inline" buru="surprise" title="Trae tus pedidos de" highlight="otro sitio"
          text={<>Sube el CSV de pedidos de <strong>Shopify</strong> (Pedidos → Exportar) o cualquier CSV con un pedido por fila. El archivo se lee en tu móvil u ordenador: no se sube entero.</>}>
          <label className="key-primary press mt-2 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-6 font-semibold">
            <FileUp className="size-5" aria-hidden /> Elegir archivo CSV
            <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
        </EmptyState>
        {errorBox}
        <ul className="flex flex-col gap-2 text-sm text-muted">
          <li>Hasta 2.000 pedidos por archivo. Si un pedido ya está importado (mismo número), se salta.</li>
          <li>Lo importado no descuenta stock: son ventas pasadas. Y no cuenta para el límite de pedidos al mes de tu plan.</li>
        </ul>
      </div>
    );
  }

  if (step === "map" && sheet) {
    const err = mappingError(mapping);
    return (
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (!err) preview(parseGeneric(sheet.records, mapping, { defaultStatus, defaultPaid })); }}>
        <div>
          <h2 className="font-display text-2xl">¿Qué es cada columna?</h2>
          <p className="mt-1 text-sm text-muted">{sheet.name} · {sheet.records.length.toLocaleString("es-ES")} filas. Lo hemos adivinado por el nombre; cámbialo si no cuadra.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field key={f.id} label={`${f.label}${f.required ? "" : " (opcional)"}`} htmlFor={`map-${f.id}`}>
              <Select id={`map-${f.id}`} value={mapping[f.id] ?? ""} onChange={(e) => setMapping({ ...mapping, [f.id as FieldId]: e.target.value || undefined })}>
                <option value="">— No está —</option>
                {sheet.headers.filter(Boolean).map((h) => <option key={h} value={h}>{h}</option>)}
              </Select>
            </Field>
          ))}
        </div>
        <div className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2">
          <Field label="Estado si no viene en el archivo" htmlFor="map-status">
            <Select id="map-status" value={defaultStatus} onChange={(e) => setDefaultStatus(e.target.value as OrderStatus)}>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABEL[s]}</option>)}
            </Select>
          </Field>
          <div className="flex items-center justify-between gap-3"><span className="text-sm">{mapping.paid ? "Si «¿Pagado?» está vacío, cuenta como cobrado" : "Están todos cobrados"}</span><Switch checked={defaultPaid} onChange={setDefaultPaid} label={mapping.paid ? "Si la columna «¿Pagado?» está vacía, cuenta como cobrado" : "Están todos cobrados"} /></div>
        </div>
        {err && <p className="text-sm text-muted">{err}</p>}
        {errorBox}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button type="submit" disabled={!!err}>Ver vista previa</Button>
          <Button type="button" variant="secondary" onClick={reset}>Elegir otro archivo</Button>
        </div>
      </form>
    );
  }

  if (step === "preview" && parsed && sheet) {
    const dupCount = parsed.orders.length - fresh.length;
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h2 className="font-display text-2xl">{fresh.length ? `${fresh.length.toLocaleString("es-ES")} pedidos para importar` : "Nada nuevo que importar"}</h2>
          <p className="mt-1 text-sm text-muted">
            {sheet.shopify ? "Export de Shopify" : "CSV"} · {sheet.name}
            {fresh.length > 0 && <> · <span className="num">{formatEUR(totals.total)}</span> en ventas, <span className="num">{formatEUR(totals.paid)}</span> cobrado</>}
          </p>
        </div>
        {(dupCount > 0 || parsed.issues.length > 0 || parsed.warnings.length > 0) && (
          <ul className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 text-sm">
            {dupCount > 0 && <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />{dupCount} ya estaban importados: se saltan.</li>}
            {parsed.warnings.map((w) => <li key={w} className="flex gap-2"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden />{w}</li>)}
            {parsed.issues.length > 0 && (
              <li className="flex gap-2"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-bad" aria-hidden />
                <span>{parsed.issues.length} filas no se pueden leer y se dejan fuera: {parsed.issues.slice(0, 3).map((i) => `fila ${i.row} (${i.message})`).join("; ")}{parsed.issues.length > 3 ? "…" : ""}</span>
              </li>
            )}
          </ul>
        )}
        {fresh.length > 0 && (
          <>
            <Field label="Canal de estos pedidos" htmlFor="imp-channel" hint="Si el negocio tiene comisión para este canal, se descuenta en cada pedido.">
              <Input id="imp-channel" value={channel} maxLength={60} onChange={(e) => setChannel(e.target.value)} placeholder="Shopify, Tienda web, Etsy…" />
            </Field>
            <PreviewList orders={fresh.slice(0, 20)} />
            {fresh.length > 20 && <p className="text-sm text-muted">Y {fresh.length - 20} más.</p>}
          </>
        )}
        {errorBox}
        <div className="flex flex-col gap-3 sm:flex-row">
          {fresh.length > 0 && <Button onClick={run}>Importar {fresh.length.toLocaleString("es-ES")} pedidos</Button>}
          <Button variant="secondary" onClick={sheet.shopify ? reset : () => setStep("map")}>{sheet.shopify ? "Elegir otro archivo" : "Cambiar columnas"}</Button>
        </div>
      </div>
    );
  }

  if (step === "running") {
    return (
      <div className="flex flex-col gap-3" role="status">
        <h2 className="font-display text-2xl">Importando…</h2>
        <div className="h-2 overflow-hidden rounded-full bg-fill"><div className="key-primary h-full origin-left rounded-full transition-transform duration-[var(--dur-short)]" style={{ transform: `scaleX(${fresh.length ? progress.done / fresh.length : 0})` }} /></div>
        <p className="num text-sm text-muted">{progress.done} de {fresh.length}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? errorBox : (
        <EmptyState size="inline" buru="surprise" title={`${progress.created.toLocaleString("es-ES")} pedidos`} highlight="importados"
          text={progress.skipped ? `${progress.skipped} se han saltado porque ya estaban.` : `Ya están en ${businessName}, con sus cobros.`}
          primary={{ label: "Ver pedidos", href: backHref }} secondary={{ label: "Importar otro archivo", onClick: reset }} />
      )}
      {error && <div className="flex flex-col gap-3 sm:flex-row"><Link href={backHref} className="inline-flex min-h-11 items-center font-semibold text-[var(--accent-text)]">Ver pedidos</Link><Button variant="secondary" onClick={reset}>Volver a empezar</Button></div>}
    </div>
  );
}

function PreviewList({ orders }: { orders: ImportOrder[] }) {
  return (
    <ul className="ruled">
      {orders.map((o) => (
        <li key={o.number} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium"><span className="num">{o.number}</span> · {o.customer ?? "Sin cliente"}</p>
            <p className="truncate text-sm text-muted">{formatDate(o.date)} · {ORDER_STATUS_LABEL[o.status]} · {o.lines.length === 1 ? o.lines[0].name : `${o.lines.length} líneas`}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="num font-semibold">{formatEUR(orderTotal(o))}</p>
            <p className={`text-xs ${o.paidCents ? "text-good" : "text-muted"}`}>{o.status === "cancelado" ? "Cancelado" : o.paidCents >= orderTotal(o) ? "Cobrado" : o.paidCents ? `Cobrado ${formatEUR(o.paidCents)}` : "Pendiente"}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
