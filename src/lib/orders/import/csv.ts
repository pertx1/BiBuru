/**
 * Lector de CSV (RFC 4180) para importar pedidos en el navegador. Puro y sin Zod.
 * Detecta el separador (coma, punto y coma —Excel en español— o tabulador), quita el BOM y admite comillas con saltos de línea.
 */

export function detectDelimiter(text: string): "," | ";" | "\t" {
  const counts = { ",": 0, ";": 0, "\t": 0 };
  let q = false;
  for (const ch of text.slice(0, 5000)) {
    if (ch === '"') q = !q;
    else if (!q && ch === "\n") break;
    else if (!q && ch in counts) counts[ch as keyof typeof counts]++;
  }
  const [best, n] = (Object.entries(counts) as [keyof typeof counts, number][]).sort((a, b) => b[1] - a[1])[0];
  return n > 0 ? best : ",";
}

/** Filas del CSV (la primera suele ser la cabecera). Se saltan las líneas vacías. */
export function parseCsv(input: string, delimiter = detectDelimiter(input.replace(/^﻿/, ""))): string[][] {
  const text = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let q = false;
  const push = () => { row.push(field); field = ""; };
  const endRow = () => { push(); if (row.some((c) => c.trim() !== "")) rows.push(row); row = []; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += ch;
    } else if (ch === '"' && field === "") q = true;
    else if (ch === delimiter) push();
    else if (ch === "\n") endRow();
    else if (ch === "\r") { if (text[i + 1] !== "\n") endRow(); }
    else field += ch;
  }
  if (field !== "" || row.length) endRow();
  return rows;
}

/** Cabecera + filas como objetos (columna → valor recortado). Columnas repetidas: gana la primera con valor. */
export function toRecords(rows: string[][]): { headers: string[]; records: Record<string, string>[] } {
  const [head = [], ...body] = rows;
  const headers = head.map((h) => h.trim());
  const records = body.map((r) => {
    const o: Record<string, string> = {};
    headers.forEach((h, i) => { const v = (r[i] ?? "").trim(); if (!(h in o) || (!o[h] && v)) o[h] = v; });
    return o;
  });
  return { headers, records };
}
