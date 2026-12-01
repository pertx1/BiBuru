// Conector de Claude: apuntar gastos (normal, repartido a partes iguales, repartido con porcentajes, categoría nueva) y errores.
// Uso: USER_ID=<uuid> node scripts/e2e/mcp-expense.mjs  (con scripts/e2e/up.sh levantado)
import { createHash } from "node:crypto";
import pg from "pg";

const base = "http://localhost:3100";
const db = new pg.Client({ connectionString: "postgres://postgres:postgres@localhost:5432/biburu_test" });
await db.connect();
const q = async (s, p) => (await db.query(s, p)).rows;
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
const U = process.env.USER_ID;
const ws = (await q("select default_workspace_id id from profiles where user_id=$1", [U]))[0].id;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
await q("delete from businesses where workspace_id=$1 and name in ('Gastos generales','Akerra','Oholtza','Bikas')", [ws]);
await q("delete from expense_categories where workspace_id=$1 and name='Alquileres'", [ws]);
await q("delete from mcp_tokens where user_id=$1", [U]);
const token = `bm_${"g".repeat(40)}`;
await q("insert into mcp_tokens (workspace_id,user_id,token_hash) values ($1,$2,$3)", [ws, U, createHash("sha256").update(token).digest("hex")]);
const mk = async (name, general = false) => (await q("insert into businesses (workspace_id,user_id,name,is_general) values ($1,$2,$3,$4) returning id", [ws, U, name, general]))[0].id;
const gen = await mk("Gastos generales", true), ak = await mk("Akerra"), oh = await mk("Oholtza"), bi = await mk("Bikas");
const spent = async (b) => Number((await q("select expense_cents from stats_totals($1,$2,$2,$3)", [ws, today, b]))[0].expense_cents);
let id = 0;
const call = async (args) => {
  const r = await fetch(`${base}/api/mcp/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name: "apuntar_gasto", arguments: args } }) });
  const j = await r.json();
  return { text: j.result?.content?.[0]?.text ?? JSON.stringify(j.error), error: j.result?.isError ?? true };
};

let r = await call({ importe: "12,50", concepto: "Bolsas", negocio: "akerra", proveedor: "Amazon" });
ok(!r.error && /Bolsas · 12,50\s€ .* en Akerra · Amazon/.test(r.text), r.text.split("\n")[0]);
ok(await spent(ak) === 1250, "Akerra suma 12,50 €");

r = await call({ importe: 90, concepto: "Alquiler local", reparto: [{ negocio: "Akerra" }, { negocio: "Oholtza" }, { negocio: "Bikas" }], categoria: "alquileres", repetir: "mensual" });
ok(!r.error && /en Gastos generales · Alquileres · se repite mensual/.test(r.text) && /Akerra 33,34 % = 30,00/.test(r.text), `a partes iguales en Gastos generales: ${r.text.split("\n")[1]}`);
ok((await q("select count(*)::int n from expense_categories where workspace_id=$1 and name='Alquileres'", [ws]))[0].n === 1, "categoría nueva creada");
ok((await q("select recurrence from expenses where workspace_id=$1 and concept='Alquiler local'", [ws]))[0].recurrence === "monthly", "se repite cada mes");

r = await call({ importe: "100", concepto: "Gestoría", reparto: [{ negocio: "Akerra", porcentaje: 70 }, { negocio: "Oholtza", porcentaje: "30" }] });
ok(!r.error && /Akerra 70 % = 70,00/.test(r.text), "reparto 70/30");
ok(await spent(ak) === 1250 + 3000 + 7000 && await spent(oh) === 3000 + 3000 && await spent(bi) === 3000 && await spent(gen) === 0, "cifras de cada negocio con sus partes");

ok((await call({ importe: 10, concepto: "X", reparto: [{ negocio: "Akerra", porcentaje: 60 }, { negocio: "Oholtza", porcentaje: 30 }] })).text.includes("suma 90 %"), "error si no suma 100 %");
ok((await call({ importe: 10, concepto: "X" })).text.includes("Dime de qué negocio"), "error sin negocio ni reparto");
ok((await call({ importe: "diez", concepto: "X", negocio: "Akerra" })).text.includes("importe no es válido"), "error de importe");
ok((await call({ importe: 10, concepto: "X", negocio: "Nada" })).text.includes("No encuentro el negocio"), "error de negocio");
ok((await q("select count(*)::int n from expenses where workspace_id=$1 and concept='X'", [ws]))[0].n === 0, "los errores no apuntan nada");
await q("delete from businesses where id in ($1,$2,$3,$4)", [gen, ak, oh, bi]);
await db.end();
