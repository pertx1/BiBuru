/**
 * Export de pedidos de Shopify (Pedidos → Exportar → CSV). Columnas reales del export (ayuda de Shopify, «Exporting orders»):
 * Name, Email, Financial Status, Paid at, Fulfillment Status, Currency, Subtotal, Shipping, Taxes, Total, Discount Amount,
 * Created at, Lineitem quantity, Lineitem name, Lineitem price, Billing Name, Billing Phone, Shipping Name, Shipping Phone,
 * Notes, Canceled at, Refunded Amount, Outstanding Balance, Phone… Un pedido con varios artículos ocupa varias filas seguidas
 * con el mismo «Name»: la primera trae los datos del pedido y las demás solo las columnas «Lineitem». Puro y sin Zod.
 */
import { capLines, clip, cleanEmail, cleanPhone, fitToTotal, MAX_IMPORT_ORDERS, parseAmount, parseDate, type ImportLine, type ImportOrder, type ParseResult } from "./model";

export const SHOPIFY_REQUIRED = ["Name", "Created at", "Lineitem name", "Lineitem quantity", "Lineitem price", "Total"] as const;

/** ¿Es un export de pedidos de Shopify? (por la cabecera) */
export function isShopifyExport(headers: string[]): boolean {
  const set = new Set(headers.map((h) => h.trim()));
  return SHOPIFY_REQUIRED.every((h) => set.has(h)) && (set.has("Financial Status") || set.has("Fulfillment Status"));
}

const low = (s: string | undefined) => (s ?? "").trim().toLowerCase();

export function parseShopify(records: Record<string, string>[]): ParseResult {
  const issues: ParseResult["issues"] = [];
  const warnings: string[] = [];
  const groups = new Map<string, { first: Record<string, string>; rows: Record<string, string>[]; row: number }>();
  records.forEach((r, i) => {
    const name = (r["Name"] ?? "").trim();
    if (!name) { issues.push({ row: i + 2, message: "Fila sin número de pedido (columna «Name»)" }); return; }
    const g = groups.get(name);
    if (g) {
      g.rows.push(r);
      if (!g.first["Created at"] && r["Created at"]) g.first = { ...r, ...g.first, "Created at": r["Created at"] };
    } else groups.set(name, { first: r, rows: [r], row: i + 2 });
  });
  const currencies = new Set<string>();
  const orders: ImportOrder[] = [];
  for (const [name, g] of groups) {
    const f = g.first;
    const date = parseDate(f["Created at"]);
    if (!date) { issues.push({ row: g.row, message: `Pedido ${name}: fecha no válida («${f["Created at"] ?? ""}»)` }); continue; }
    if (f["Currency"]) currencies.add(f["Currency"].trim().toUpperCase());
    const lines: ImportLine[] = [];
    let bad = false;
    for (const r of g.rows) {
      const lname = clip(r["Lineitem name"], 80);
      if (!lname) continue;
      const qty = Number((r["Lineitem quantity"] ?? "").trim());
      const price = parseAmount(r["Lineitem price"]);
      if (!Number.isInteger(qty) || qty < 1 || qty > 10000 || price === null || price < 0) { bad = true; break; }
      lines.push({ name: lname, quantity: qty, unitPriceCents: price });
    }
    if (bad) { issues.push({ row: g.row, message: `Pedido ${name}: cantidad o precio de un artículo no válidos` }); continue; }
    const shipping = parseAmount(f["Shipping"]) ?? 0;
    if (shipping > 0) lines.push({ name: "Envío", quantity: 1, unitPriceCents: shipping });
    const total = parseAmount(f["Total"]);
    if (total === null || total < 0) { issues.push({ row: g.row, message: `Pedido ${name}: total no válido` }); continue; }
    if (!lines.length) lines.push({ name: `Pedido ${name}`.slice(0, 80), quantity: 1, unitPriceCents: total });
    const taxes = parseAmount(f["Taxes"]) ?? 0;
    const fitted = capLines(fitToTotal(lines, total, taxes > 0 ? "Impuestos" : "Ajuste"));

    const fin = low(f["Financial Status"]);
    const canceled = !!(f["Canceled at"] ?? "").trim() || fin === "voided" || fin === "refunded";
    const fulfilled = low(f["Fulfillment Status"]) === "fulfilled";
    let paid = 0;
    if (!canceled) {
      if (fin === "paid" || fin === "partially_refunded") paid = total;
      else if (fin === "partially_paid") {
        const out = parseAmount(f["Outstanding Balance"]);
        paid = out !== null && out > 0 ? Math.max(0, total - out) : 0;
      }
    }
    orders.push({
      number: name.slice(0, 40), date,
      customer: clip(f["Billing Name"], 120) ?? clip(f["Shipping Name"], 120),
      email: cleanEmail(f["Email"]),
      phone: cleanPhone(f["Phone"]) ?? cleanPhone(f["Billing Phone"]) ?? cleanPhone(f["Shipping Phone"]),
      status: canceled ? "cancelado" : fulfilled ? "enviado" : "sin_hacer",
      paidCents: paid, paidOn: paid ? parseDate(f["Paid at"]) ?? date : null,
      notes: clip(f["Notes"], 2000),
      lines: fitted,
    });
  }
  const foreign = [...currencies].filter((c) => c !== "EUR");
  if (foreign.length) warnings.push(`Hay importes en ${foreign.join(", ")}: se importan tal cual, como si fueran euros.`);
  if (orders.length > MAX_IMPORT_ORDERS) warnings.push(`El archivo tiene ${orders.length} pedidos: se importan los ${MAX_IMPORT_ORDERS} primeros. Divide el resto en otro archivo.`);
  return { orders: orders.slice(0, MAX_IMPORT_ORDERS), issues, warnings };
}
