import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectDelimiter, parseCsv, toRecords } from "./csv";
import { guessMapping, mappingError, parseGeneric, readPaid, readStatus } from "./generic";
import { capLines, fitToTotal, importKey, normalizeRef, orderTotal, parseAmount, parseDate } from "./model";
import { isShopifyExport, parseShopify } from "./shopify";

const fixture = (f: string) => readFileSync(path.join(import.meta.dirname, "fixtures", f), "utf8");

describe("CSV", () => {
  it("comillas, saltos de línea dentro de un campo, BOM y separador", () => {
    const rows = parseCsv('﻿a,b\n"x, y","línea 1\nlínea 2"\r\n"con ""comillas""",2\n\n');
    expect(rows).toEqual([["a", "b"], ["x, y", "línea 1\nlínea 2"], ['con "comillas"', "2"]]);
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\n")).toBe("\t");
    expect(detectDelimiter("solo")).toBe(",");
  });
  it("importes y fechas", () => {
    expect(parseAmount("12.50")).toBe(1250);
    expect(parseAmount("1.234,50 €")).toBe(123450);
    expect(parseAmount("$9.9")).toBe(990);
    expect(parseAmount("")).toBe(0);
    expect(parseAmount("n/a")).toBeNull();
    expect(parseDate("2026-11-03 10:14:02 +0100")).toBe("2026-11-03");
    expect(parseDate("5/3/26")).toBe("2026-03-05");
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("ayer")).toBeNull();
  });
  it("clave de duplicado", () => {
    expect(normalizeRef(" #1001 ")).toBe("1001");
    expect(importKey("b", "#A 12")).toBe("imp:b:a12");
  });
});

describe("ajustar al total", () => {
  it("descuento: rebaja desde la última línea y parte unidades", () => {
    const out = fitToTotal([{ name: "Taza", quantity: 2, unitPriceCents: 1500 }], 2701);
    expect(orderTotal({ lines: out })).toBe(2701);
    expect(out.every((l) => l.unitPriceCents >= 0)).toBe(true);
  });
  it("impuestos aparte: línea más", () => {
    const out = fitToTotal([{ name: "Lámina", quantity: 1, unitPriceCents: 10000 }], 12100, "Impuestos");
    expect(out.at(-1)).toEqual({ name: "Impuestos", quantity: 1, unitPriceCents: 2100 });
  });
  it("descuento mayor que todo: queda a 0", () => {
    expect(orderTotal({ lines: fitToTotal([{ name: "a", quantity: 3, unitPriceCents: 100 }], 0) })).toBe(0);
  });
  it("más de 100 líneas se juntan", () => {
    const lines = Array.from({ length: 120 }, (_, i) => ({ name: `L${i}`, quantity: 1, unitPriceCents: 100 }));
    const out = capLines(lines);
    expect(out).toHaveLength(100);
    expect(orderTotal({ lines: out })).toBe(12000);
  });
});

describe("Shopify", () => {
  const { headers, records } = toRecords(parseCsv(fixture("shopify-orders.csv")));
  it("reconoce el export", () => {
    expect(isShopifyExport(headers)).toBe(true);
    expect(isShopifyExport(["Pedido", "Fecha"])).toBe(false);
  });
  const r = parseShopify(records);
  it("un pedido por «Name», con sus líneas, envío y descuento", () => {
    expect(r.issues).toEqual([]);
    expect(r.orders.map((o) => o.number)).toEqual(["#1001", "#1002", "#1003", "#1004"]);
    const o = r.orders[0];
    expect(o).toMatchObject({ date: "2026-11-03", customer: "Lucía Pérez", email: "lucia@example.com", phone: "+34 600 111 222", status: "enviado", paidCents: 4995, paidOn: "2026-11-03", notes: "Envolver para regalo" });
    expect(orderTotal(o)).toBe(4995);
    expect(o.lines.map((l) => l.name)).toContain("Envío");
  });
  it("estados y cobros", () => {
    const [, p2, p3, p4] = r.orders;
    expect(p2).toMatchObject({ status: "sin_hacer", paidCents: 0, paidOn: null });
    expect(p2.lines[0].name).toBe('Vela de soja, "Higo"');
    expect(p3).toMatchObject({ status: "cancelado", paidCents: 0 });
    expect(orderTotal(p3)).toBe(1500);
    expect(p4).toMatchObject({ status: "sin_hacer", paidCents: 6050, customer: "Jon Díaz", phone: null, email: null });
    expect(orderTotal(p4)).toBe(12100);
    expect(p4.lines.at(-1)?.name).toBe("Impuestos");
    expect(p4.lines[0].name).toBe("Lámina A3 edición limitada");
  });
});

describe("CSV genérico", () => {
  const { headers, records } = toRecords(parseCsv(fixture("generico.csv")));
  it("adivina las columnas", () => {
    const m = guessMapping(headers);
    expect(m).toMatchObject({ number: "Pedido", date: "Fecha", customer: "Cliente", product: "Artículo", quantity: "Uds", price: "Precio", paid: "Pagado", status: "Estado" });
    expect(mappingError(m)).toBeNull();
    expect(mappingError({ number: "Pedido" })).toMatch(/fecha/);
  });
  it("agrupa por número y respeta pagado y estado", () => {
    const r = parseGeneric(records, guessMapping(headers), { defaultStatus: "enviado", defaultPaid: true });
    expect(r.orders.map((o) => o.number)).toEqual(["A-1", "A-2", "A-4"]);
    expect(r.orders[0]).toMatchObject({ status: "enviado", paidCents: 3400, customer: "Lucía" });
    expect(r.orders[0].lines).toHaveLength(2);
    expect(r.orders[1]).toMatchObject({ date: "2026-11-05", status: "sin_hacer", paidCents: 0 });
    expect(orderTotal(r.orders[1])).toBe(123400);
    // Sin dato de pago: el valor por defecto elegido.
    expect(r.orders[2]).toMatchObject({ status: "enviado", paidCents: 800 });
    expect(r.issues.map((i) => i.row)).toEqual([7, 5]);
  });
  it("solo con total y sin producto", () => {
    const r = parseGeneric([{ n: "9", f: "2026-01-02", t: "10,00" }], { number: "n", date: "f", total: "t" }, { defaultStatus: "sin_hacer", defaultPaid: false });
    expect(r.orders[0]).toMatchObject({ number: "9", paidCents: 0, lines: [{ name: "Pedido 9", quantity: 1, unitPriceCents: 1000 }] });
  });
  it("lee sí/no y estados", () => {
    expect(readPaid("Sí")).toBe(true);
    expect(readPaid("pendiente")).toBe(false);
    expect(readPaid("quizá")).toBeNull();
    expect(readStatus("Cancelled")).toBe("cancelado");
    expect(readStatus("fulfilled")).toBe("enviado");
    expect(readStatus("unfulfilled")).toBe("sin_hacer");
    expect(readStatus("raro")).toBeNull();
  });
});
