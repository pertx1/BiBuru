/**
 * CSV de cualquier sitio con mapeo de columnas (la persona elige qué columna es cada dato; se adivina por el nombre).
 * Varias filas con el mismo número de pedido = un pedido con varias líneas. Puro y sin Zod.
 */
import type { OrderStatus } from "@/lib/constants";
import { capLines, clip, cleanEmail, cleanPhone, MAX_IMPORT_ORDERS, parseAmount, parseDate, type ImportLine, type ImportOrder, type ParseResult } from "./model";

export const FIELDS = [
  { id: "number", label: "Nº de pedido", required: true, guess: ["numero de pedido", "n pedido", "pedido", "order", "order number", "order id", "name", "id", "referencia", "ref", "numero"] },
  { id: "date", label: "Fecha", required: true, guess: ["fecha", "date", "created at", "fecha pedido", "dia"] },
  { id: "product", label: "Producto", required: false, guess: ["producto", "articulo", "product", "item", "lineitem name", "descripcion", "concepto"] },
  { id: "quantity", label: "Cantidad", required: false, guess: ["cantidad", "uds", "unidades", "quantity", "qty", "lineitem quantity"] },
  { id: "price", label: "Precio por unidad", required: false, guess: ["precio", "precio unidad", "price", "unit price", "lineitem price", "pvp"] },
  { id: "total", label: "Total del pedido", required: false, guess: ["total", "importe", "amount", "total pedido"] },
  { id: "customer", label: "Cliente", required: false, guess: ["cliente", "nombre", "customer", "comprador", "billing name", "nombre cliente"] },
  { id: "email", label: "Correo", required: false, guess: ["email", "correo", "e mail", "mail"] },
  { id: "phone", label: "Teléfono", required: false, guess: ["telefono", "phone", "movil", "tlf"] },
  { id: "paid", label: "¿Pagado?", required: false, guess: ["pagado", "paid", "cobrado", "estado de pago", "financial status", "pago"] },
  { id: "status", label: "Estado", required: false, guess: ["estado", "status", "fulfillment status", "envio"] },
  { id: "notes", label: "Notas", required: false, guess: ["notas", "notes", "comentarios", "observaciones"] },
] as const;
export type FieldId = (typeof FIELDS)[number]["id"];
export type Mapping = Partial<Record<FieldId, string>>;
export type GenericOptions = { defaultStatus: OrderStatus; defaultPaid: boolean };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Adivina qué columna es cada dato (nombre exacto primero, luego que lo contenga). Una columna no se usa dos veces. */
export function guessMapping(headers: string[]): Mapping {
  const used = new Set<string>();
  const out: Mapping = {};
  const nh = headers.map((h) => [h, norm(h)] as const);
  for (const pass of ["exact", "contains"] as const) {
    for (const f of FIELDS) {
      if (out[f.id]) continue;
      for (const g of f.guess) {
        const hit = nh.find(([h, n]) => !used.has(h) && (pass === "exact" ? n === g : n.includes(g)));
        if (hit) { out[f.id] = hit[0]; used.add(hit[0]); break; }
      }
    }
  }
  return out;
}

export function mappingError(m: Mapping): string | null {
  if (!m.number) return "Elige la columna con el número de pedido.";
  if (!m.date) return "Elige la columna con la fecha.";
  if (!m.price && !m.total) return "Elige la columna del precio o la del total.";
  return null;
}

const YES = new Set(["si", "sí", "yes", "y", "true", "1", "x", "pagado", "pagada", "paid", "cobrado", "cobrada", "ok"]);
const NO = new Set(["no", "n", "false", "0", "pendiente", "pending", "sin pagar", "unpaid", "no pagado"]);
export function readPaid(raw: string | undefined): boolean | null {
  const t = norm(raw ?? "");
  if (!t) return null;
  if (YES.has(t) || t === "si") return true;
  if (NO.has(t)) return false;
  return null;
}
export function readStatus(raw: string | undefined): OrderStatus | null {
  const t = norm(raw ?? "");
  if (!t) return null;
  if (/cancel|anulad|devuelt|refund|void/.test(t)) return "cancelado";
  if (/unfulfilled|sin enviar|no enviado/.test(t)) return "sin_hacer";
  if (/enviad|entregad|fulfilled|complet|shipped|delivered|hecho/.test(t)) return "enviado";
  if (/paquete|packed/.test(t)) return "en_paquete";
  if (/pendiente|sin hacer|unfulfilled|nuevo|open|abiert/.test(t)) return "sin_hacer";
  return null;
}

export function parseGeneric(records: Record<string, string>[], m: Mapping, opts: GenericOptions): ParseResult {
  const issues: ParseResult["issues"] = [];
  const get = (r: Record<string, string>, f: FieldId) => (m[f] ? r[m[f]!] ?? "" : "");
  const groups = new Map<string, { rows: Record<string, string>[]; row: number }>();
  records.forEach((r, i) => {
    const n = get(r, "number").trim();
    if (!n) { issues.push({ row: i + 2, message: "Fila sin número de pedido" }); return; }
    const g = groups.get(n);
    if (g) g.rows.push(r); else groups.set(n, { rows: [r], row: i + 2 });
  });
  const orders: ImportOrder[] = [];
  for (const [num, g] of groups) {
    const f = g.rows[0];
    const date = parseDate(get(f, "date"));
    if (!date) { issues.push({ row: g.row, message: `Pedido ${num}: fecha no válida («${get(f, "date")}»)` }); continue; }
    const lines: ImportLine[] = [];
    let error: string | null = null;
    if (m.price) {
      for (const r of g.rows) {
        const price = parseAmount(get(r, "price"));
        const qtyRaw = get(r, "quantity").trim();
        const qty = qtyRaw ? Number(qtyRaw.replace(",", ".")) : 1;
        if (price === null || price < 0) { error = "precio no válido"; break; }
        if (!Number.isInteger(qty) || qty < 1 || qty > 10000) { error = "cantidad no válida"; break; }
        lines.push({ name: clip(get(r, "product"), 80) ?? `Pedido ${num}`.slice(0, 80), quantity: qty, unitPriceCents: price });
      }
    } else {
      const total = parseAmount(get(f, "total"));
      if (total === null || total < 0) error = "total no válido";
      else lines.push({ name: clip(get(f, "product"), 80) ?? `Pedido ${num}`.slice(0, 80), quantity: 1, unitPriceCents: total });
    }
    if (error) { issues.push({ row: g.row, message: `Pedido ${num}: ${error}` }); continue; }
    const status = readStatus(get(f, "status")) ?? opts.defaultStatus;
    const paidFlag = m.paid ? readPaid(get(f, "paid")) : null;
    const total = lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    const paid = status !== "cancelado" && (paidFlag ?? opts.defaultPaid) ? total : 0;
    orders.push({
      number: num.slice(0, 40), date,
      customer: clip(get(f, "customer"), 120), email: cleanEmail(get(f, "email")), phone: cleanPhone(get(f, "phone")),
      status, paidCents: paid, paidOn: paid ? date : null, notes: clip(get(f, "notes"), 2000), lines: capLines(lines),
    });
  }
  const warnings = orders.length > MAX_IMPORT_ORDERS ? [`El archivo tiene ${orders.length} pedidos: se importan los ${MAX_IMPORT_ORDERS} primeros. Divide el resto en otro archivo.`] : [];
  return { orders: orders.slice(0, MAX_IMPORT_ORDERS), issues, warnings };
}
