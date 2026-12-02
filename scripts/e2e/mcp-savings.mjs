// Conector de Claude: apartar_ahorro (sin objetivo → «Ahorro general»; con objetivo existente; objetivo nuevo con meta) y ver_ahorro.
// Uso: USER_ID=<uuid> node scripts/e2e/mcp-savings.mjs  (con scripts/e2e/up.sh levantado)
import { createHash } from "node:crypto";
import pg from "pg";

const base = "http://localhost:3100";
const db = new pg.Client({ connectionString: "postgres://postgres:postgres@localhost:5432/biburu_test" });
await db.connect();
const q = async (s, p) => (await db.query(s, p)).rows;
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
const sp = (t) => t.replace(/[  ]/g, " ");
const U = process.env.USER_ID;
const ws = (await q("select default_workspace_id id from profiles where user_id=$1", [U]))[0].id;
for (const t of ["savings_moves", "savings_jars", "personal_movements", "personal_finance"]) await q(`delete from ${t} where user_id=$1`, [U]);
await q("delete from mcp_tokens where user_id=$1", [U]);
await q("delete from businesses where workspace_id=$1 and name='Ahorro SL'", [ws]);
const biz = (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,'Ahorro SL') returning id", [ws, U]))[0].id;
// Beneficio neto de los negocios: 1.000 € (un pedido de hace un mes). El disponible parte de ahí.
const [o] = await q("insert into orders (workspace_id,user_id,business_id,order_date,status,customer) values ($1,$2,$3,current_date - 30,'enviado','x') returning id", [ws, U, biz]);
await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'P',1,100000)", [ws, U, o.id]);
const token = `bm_${"s".repeat(40)}`;
await q("insert into mcp_tokens (workspace_id,user_id,token_hash) values ($1,$2,$3)", [ws, U, createHash("sha256").update(token).digest("hex")]);
await q("insert into savings_jars (workspace_id,user_id,name,emoji,target_cents,target_date) values ($1,$2,'AirPods Max','🎧',30600,'2027-02-28')", [ws, U]);
const stats = async () => JSON.stringify(await q("select * from stats_totals($1,'2000-01-01','2100-01-01')", [ws]));
const before = await stats();
let id = 0;
const call = async (name, args = {}) => {
  const r = await fetch(`${base}/api/mcp/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } }) });
  const j = await r.json();
  return { text: sp(j.result?.content?.[0]?.text ?? JSON.stringify(j.error)), error: j.result?.isError ?? true };
};

const list = await (await fetch(`${base}/api/mcp/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "tools/list" }) })).json();
const names = list.result.tools.map((t) => t.name);
ok(names.includes("apartar_ahorro") && names.includes("ver_ahorro"), "las dos herramientas están en tools/list");

let r = await call("apartar_ahorro", { importe: "50", concepto: "Por si acaso" });
ok(!r.error && /Apartado 50,00 € a 🐷 Ahorro general/.test(r.text) && /Saldo disponible: 950,00 €/.test(r.text), r.text.split("\n")[0]);

r = await call("apartar_ahorro", { importe: 120, concepto: "Mitad del beneficio", fecha: "ayer", objetivo: "AirPods Max 306 €" });
ok(!r.error && /a 🎧 AirPods Max/.test(r.text) && /120,00 € \/ 306,00 € \(39,2 %\)/.test(r.text), `suma al objetivo existente: ${r.text.split("\n")[1]}`);
ok((await q("select count(*)::int n from savings_jars where user_id=$1 and name='AirPods Max'", [U]))[0].n === 1, "no duplica el objetivo");

r = await call("apartar_ahorro", { importe: "25,50", concepto: "Empiezo", objetivo: "Viaje a Japón 2.000 €" });
ok(!r.error && /objetivo nuevo, meta 2\.000,00 €/.test(r.text) && /25,50 € \/ 2\.000,00 € \(1,3 %\)/.test(r.text), "crea el objetivo nuevo con su meta");

r = await call("apartar_ahorro", { importe: "5000" });
ok(r.error && /Solo tienes 804,50 € disponibles/.test(r.text), `no deja apartar más de lo disponible: ${r.text}`);

r = await call("ver_ahorro");
ok(!r.error && /Saldo disponible: 804,50 €/.test(r.text) && /Total ahorrado: 195,50 €/.test(r.text) && /beneficio neto de todos los negocios desde el principio 1\.000,00 €/.test(r.text), "ver_ahorro: disponible = beneficio neto − ahorrado");
ok(/🎧 AirPods Max: 120,00 € \/ 306,00 € \(39,2 %\)/.test(r.text) && /Ahorro general: 50,00 € \(sin meta\)/.test(r.text) && /Viaje a Japón: 25,50 € \/ 2\.000,00 € \(1,3 %\)/.test(r.text), "ver_ahorro: cada objetivo con ahorrado / meta / %");

ok(await stats() === before, "no cuenta como gasto de ningún negocio (cifras iguales)");
ok((await q("select count(*)::int n from expenses where workspace_id=$1", [ws]))[0].n === 0, "no se crea ningún gasto");
await q("delete from businesses where id=$1", [biz]);
await db.end();
