/**
 * Base de datos falsa en memoria para probar las herramientas del conector (solo tests): imita lo justo del cliente de
 * Supabase (select/insert/update/delete con eq, in, is, gte, lte, lt, ilike, order, limit, single y maybeSingle).
 * No entiende relaciones anidadas ni `or`: las herramientas que las usan se prueban de otro modo.
 */
type Row = Record<string, unknown>;
type Filter = (r: Row) => boolean;

let seq = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

export function fakeDb(tables: Record<string, Row[]>, rpcs: Record<string, (args: Row) => unknown> = {}) {
  const calls: { table: string; op: string; payload?: unknown }[] = [];
  const tableOf = (name: string) => (tables[name] ??= []);

  function builder(table: string) {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | Row[] | null = null;
    const filters: Filter[] = [];
    const orderBy: { col: string; asc: boolean }[] = [];
    let lim: number | null = null;
    let returning = false;
    let head = false;

    const run = () => {
      const rows = tableOf(table);
      if (op === "insert") {
        const list = (Array.isArray(payload) ? payload : [payload!]).map((r) => ({ id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...r }));
        rows.push(...list);
        calls.push({ table, op, payload });
        return { data: list, error: null };
      }
      let hit = rows.filter((r) => filters.every((f) => f(r)));
      if (op === "update") { for (const r of hit) Object.assign(r, payload); calls.push({ table, op, payload }); }
      if (op === "delete") { tables[table] = rows.filter((r) => !hit.includes(r)); calls.push({ table, op }); }
      for (const o of [...orderBy].reverse()) hit = [...hit].sort((a, b) => (String(a[o.col] ?? "") < String(b[o.col] ?? "") ? -1 : String(a[o.col] ?? "") > String(b[o.col] ?? "") ? 1 : 0) * (o.asc ? 1 : -1));
      if (lim !== null) hit = hit.slice(0, lim);
      return { data: op === "select" || returning ? hit : null, error: null, count: hit.length };
    };

    const q = {
      select(_cols?: string, opts?: { head?: boolean }) { if (op !== "select") returning = true; head = !!opts?.head; return q; },
      insert(p: Row | Row[]) { op = "insert"; payload = p; return q; },
      update(p: Row) { op = "update"; payload = p; return q; },
      delete() { op = "delete"; return q; },
      eq(c: string, v: unknown) { filters.push((r) => r[c] === v); return q; },
      neq(c: string, v: unknown) { filters.push((r) => r[c] !== v); return q; },
      in(c: string, v: unknown[]) { filters.push((r) => v.includes(r[c])); return q; },
      is(c: string, v: unknown) { filters.push((r) => (r[c] ?? null) === v); return q; },
      not(c: string, _o: string, v: unknown) { filters.push((r) => (r[c] ?? null) !== v); return q; },
      gte(c: string, v: string) { filters.push((r) => String(r[c]) >= v); return q; },
      gt(c: string, v: number) { filters.push((r) => Number(r[c]) > v); return q; },
      lte(c: string, v: string) { filters.push((r) => String(r[c]) <= v); return q; },
      lt(c: string, v: string) { filters.push((r) => String(r[c]) < v); return q; },
      ilike(c: string, pat: string) {
        const re = new RegExp(`^${pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".")}$`, "i");
        filters.push((r) => re.test(String(r[c] ?? ""))); return q;
      },
      or() { return q; },
      order(col: string, o?: { ascending?: boolean }) { orderBy.push({ col, asc: o?.ascending !== false }); return q; },
      limit(n: number) { lim = n; return q; },
      async single() { const r = run(); const d = (r.data as Row[] | null) ?? []; return d.length === 1 ? { data: d[0], error: null } : { data: null, error: { message: `single: ${d.length}`, code: "PGRST116" } }; },
      async maybeSingle() { const r = run(); return { data: ((r.data as Row[] | null) ?? [])[0] ?? null, error: null }; },
      then<T>(ok: (v: { data: unknown; error: null; count?: number }) => T, ko?: (e: unknown) => T) {
        try { const r = run(); return Promise.resolve(head ? { ...r, data: null } : r).then(ok, ko); } catch (e) { return Promise.reject(e).then(ok, ko); }
      },
    };
    return q;
  }
  const db = {
    from: (t: string) => builder(t),
    rpc: async (name: string, args: Row) => { calls.push({ table: name, op: "rpc", payload: args }); return { data: rpcs[name] ? rpcs[name](args) : null, error: null }; },
  };
  return { db: db as never, tables, calls };
}
