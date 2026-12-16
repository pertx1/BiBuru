import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.DATABASE_TEST_URL;
const d = url ? describe : describe.skip;

/**
 * Crear: colaboraciones (brand_deals + entregables + cobros), ideas (content_ideas) y atribución (tracking_links,
 * orders.source_post_id, post_attribution). RLS por espacio, FK compuestas, cobros → ingresos y cifras intactas sin colaboraciones.
 */
d("creator tools", () => {
  const db = new Client({ connectionString: url });
  const ids = { alice: "", bob: "", ws: "", bWs: "", biz: "", biz2: "", bBiz: "", post: "", bPost: "" };
  const q = (sql: string, p: unknown[] = []) => db.query(sql, p);
  async function as<T>(uid: string | null, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query(uid ? "set local role authenticated" : "set local role anon");
      if (uid) await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      return await fn(db);
    } finally { await db.query("rollback"); }
  }
  /** Igual que `as` pero confirmando (para encadenar triggers y comprobar después). */
  async function asCommit<T>(uid: string, fn: (c: Client) => Promise<T>) {
    await db.query("begin");
    try {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
      const r = await fn(db);
      await db.query("commit");
      return r;
    } catch (e) { await db.query("rollback"); throw e; }
  }
  const stats = async () => (await q("select * from stats_totals($1,'2026-01-01','2026-12-31',null) order by business_id", [ids.ws])).rows;
  const monthly = async () => (await q("select * from stats_monthly($1,'2026-01-01','2026-12-31',null)", [ids.ws])).rows;

  beforeAll(async () => {
    await db.connect();
    await q("truncate auth.users cascade");
    ids.alice = (await q("insert into auth.users (email) values ('a@x.com') returning id")).rows[0].id;
    ids.bob = (await q("insert into auth.users (email) values ('b@x.com') returning id")).rows[0].id;
    ids.ws = (await q("select id from workspaces where owner_id=$1", [ids.alice])).rows[0].id;
    ids.bWs = (await q("select id from workspaces where owner_id=$1", [ids.bob])).rows[0].id;
    const biz = async (ws: string, uid: string, name: string) => (await q("insert into businesses (workspace_id,user_id,name) values ($1,$2,$3) returning id", [ws, uid, name])).rows[0].id;
    ids.biz = await biz(ids.ws, ids.alice, "Tienda");
    ids.biz2 = await biz(ids.ws, ids.alice, "Canal");
    ids.bBiz = await biz(ids.bWs, ids.bob, "Otra");
    ids.post = (await q("insert into social_posts (workspace_id,user_id,title) values ($1,$2,'Reel') returning id", [ids.ws, ids.alice])).rows[0].id;
    ids.bPost = (await q("insert into social_posts (workspace_id,user_id,title) values ($1,$2,'Ajeno') returning id", [ids.bWs, ids.bob])).rows[0].id;
    // Cifras de partida: un pedido y un ingreso normal.
    const o = (await q("insert into orders (workspace_id,user_id,business_id,order_date,status) values ($1,$2,$3,'2026-11-03','enviado') returning id", [ids.ws, ids.alice, ids.biz])).rows[0].id;
    await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'Taza',2,1500)", [ids.ws, ids.alice, o]);
    await q("insert into incomes (workspace_id,user_id,business_id,income_date,source,amount_cents) values ($1,$2,$3,'2026-11-05','Mercadillo',3000)", [ids.ws, ids.alice, ids.biz]);
  });
  afterAll(async () => { await db.end(); });

  it("sin cobros de colaboraciones las cifras son idénticas (colaboraciones, entregables, ideas y enlaces no suman)", async () => {
    const before = { t: await stats(), m: await monthly() };
    await asCommit(ids.alice, async (c) => {
      const deal = (await c.query("insert into brand_deals (workspace_id,user_id,business_id,brand,amount_cents,status) values ($1,$2,$3,'Marca A',30000,'facturada') returning id", [ids.ws, ids.alice, ids.biz])).rows[0].id;
      await c.query("insert into brand_deal_deliverables (workspace_id,user_id,deal_id,kind,due_on,post_id) values ($1,$2,$3,'reel','2026-12-20',$4)", [ids.ws, ids.alice, deal, ids.post]);
      await c.query("insert into content_ideas (workspace_id,user_id,title,deal_id) values ($1,$2,'Idea',$3)", [ids.ws, ids.alice, deal]);
      await c.query("insert into tracking_links (workspace_id,user_id,post_id,code,dest_kind,dest_value) values ($1,$2,$3,'abc2345','whatsapp','34600112233')", [ids.ws, ids.alice, ids.post]);
    });
    expect({ t: await stats(), m: await monthly() }).toEqual(before);
    expect((await q("select due_cents from brand_deals where brand='Marca A'")).rows[0].due_cents).toBe("30000");
  });

  it("cobros: suman paid_cents, se apuntan como ingreso del negocio y al cobrarlo todo pasa a «cobrada»", async () => {
    const deal = (await q("select id from brand_deals where brand='Marca A'")).rows[0].id;
    const inc0 = (await stats()).find((r) => r.business_id === ids.biz).income_cents;
    const p1 = await asCommit(ids.alice, async (c) => (await c.query("insert into brand_deal_payments (workspace_id,user_id,deal_id,paid_on,amount_cents,method) values ($1,$2,$3,'2026-11-10',10000,'bizum') returning id", [ids.ws, ids.alice, deal])).rows[0].id);
    let row = (await q("select status, paid_cents, due_cents from brand_deals where id=$1", [deal])).rows[0];
    expect(row).toEqual({ status: "facturada", paid_cents: "10000", due_cents: "20000" });
    const income = (await q("select business_id, income_date::text, source, concept, amount_cents, method from incomes where external_id=$1", [`collab:${p1}`])).rows;
    expect(income).toEqual([{ business_id: ids.biz, income_date: "2026-11-10", source: "Colaboración", concept: "Marca A", amount_cents: 10000, method: "bizum" }]);
    expect(Number((await stats()).find((r) => r.business_id === ids.biz).income_cents)).toBe(Number(inc0) + 10000);

    const p2 = await asCommit(ids.alice, async (c) => (await c.query("insert into brand_deal_payments (workspace_id,user_id,deal_id,paid_on,amount_cents) values ($1,$2,$3,'2026-12-01',20000) returning id", [ids.ws, ids.alice, deal])).rows[0].id);
    row = (await q("select status, paid_cents, due_cents from brand_deals where id=$1", [deal])).rows[0];
    expect(row).toEqual({ status: "cobrada", paid_cents: "30000", due_cents: "0" });

    // Deshacer el último cobro: vuelve a deberse y deja de contar como ingreso.
    await asCommit(ids.alice, (c) => c.query("delete from brand_deal_payments where id=$1", [p2]));
    row = (await q("select status, paid_cents, due_cents from brand_deals where id=$1", [deal])).rows[0];
    expect(row).toEqual({ status: "entregada", paid_cents: "10000", due_cents: "20000" });
    expect((await q("select count(*)::int n from incomes where external_id=$1", [`collab:${p2}`])).rows[0].n).toBe(0);

    // Cambiar de negocio mueve el ingreso; sin negocio, no hay ingreso.
    await asCommit(ids.alice, (c) => c.query("update brand_deals set business_id=$2 where id=$1", [deal, ids.biz2]));
    expect((await q("select business_id from incomes where external_id=$1", [`collab:${p1}`])).rows[0].business_id).toBe(ids.biz2);
    await asCommit(ids.alice, (c) => c.query("update brand_deals set business_id=null where id=$1", [deal]));
    expect((await q("select count(*)::int n from incomes where external_id=$1", [`collab:${p1}`])).rows[0].n).toBe(0);
    await asCommit(ids.alice, (c) => c.query("update brand_deals set business_id=$2 where id=$1", [deal, ids.biz]));
    expect((await q("select count(*)::int n from incomes where external_id=$1", [`collab:${p1}`])).rows[0].n).toBe(1);

    // Borrar la colaboración borra sus cobros y sus ingresos.
    await asCommit(ids.alice, (c) => c.query("delete from brand_deals where id=$1", [deal]));
    expect((await q("select count(*)::int n from incomes where external_id like 'collab:%'")).rows[0].n).toBe(0);
    expect(Number((await stats()).find((r) => r.business_id === ids.biz).income_cents)).toBe(Number(inc0));
  });

  it("RLS: nadie ve ni toca lo de otro espacio, y las FK compuestas no cruzan espacios", async () => {
    const deal = (await q("insert into brand_deals (workspace_id,user_id,brand) values ($1,$2,'Privada') returning id", [ids.ws, ids.alice])).rows[0].id;
    await q("insert into brand_deal_payments (workspace_id,user_id,deal_id,paid_on,amount_cents) values ($1,$2,$3,'2026-12-01',100)", [ids.ws, ids.alice, deal]);
    await q("insert into brand_deal_deliverables (workspace_id,user_id,deal_id,kind) values ($1,$2,$3,'story')", [ids.ws, ids.alice, deal]);
    await q("insert into content_ideas (workspace_id,user_id,title) values ($1,$2,'Secreta')", [ids.ws, ids.alice]);
    for (const t of ["brand_deals", "brand_deal_deliverables", "brand_deal_payments", "content_ideas", "tracking_links"]) {
      const n = (await as(ids.bob, (c) => c.query(`select count(*)::int n from ${t}`))).rows[0].n;
      expect(n, t).toBe(0);
      const mine = (await as(ids.alice, (c) => c.query(`select count(*)::int n from ${t}`))).rows[0].n;
      expect(mine, t).toBeGreaterThan(0);
    }
    const upd = await as(ids.bob, (c) => c.query("update brand_deals set brand='x' where id=$1", [deal]));
    expect(upd.rowCount).toBe(0);
    // Bob no puede apuntar en el espacio de Alice ni enlazar lo suyo con lo de Alice.
    await expect(as(ids.bob, (c) => c.query("insert into brand_deals (workspace_id,user_id,brand) values ($1,$2,'x')", [ids.ws, ids.bob]))).rejects.toThrow();
    await expect(as(ids.bob, (c) => c.query("insert into brand_deal_payments (workspace_id,user_id,deal_id,paid_on,amount_cents) values ($1,$2,$3,'2026-12-01',100)", [ids.bWs, ids.bob, deal]))).rejects.toThrow();
    await expect(as(ids.bob, (c) => c.query("insert into brand_deals (workspace_id,user_id,brand,business_id) values ($1,$2,'x',$3)", [ids.bWs, ids.bob, ids.biz]))).rejects.toThrow();
    await expect(as(ids.bob, (c) => c.query("insert into tracking_links (workspace_id,user_id,post_id,code,dest_kind,dest_value) values ($1,$2,$3,'zzz2345','url','https://x.com')", [ids.bWs, ids.bob, ids.post]))).rejects.toThrow();
    await expect(as(ids.alice, (c) => c.query("insert into content_ideas (workspace_id,user_id,title,post_id) values ($1,$2,'x',$3)", [ids.ws, ids.alice, ids.bPost]))).rejects.toThrow();
    // Un pedido no puede venir de una publicación de otro espacio.
    await expect(as(ids.alice, (c) => c.query("insert into orders (workspace_id,user_id,business_id,order_date,status,source_post_id) values ($1,$2,$3,'2026-12-01','enviado',$4)", [ids.ws, ids.alice, ids.biz, ids.bPost]))).rejects.toThrow();
    // Valores fuera de rango.
    await expect(as(ids.alice, (c) => c.query("insert into brand_deals (workspace_id,user_id,brand,status) values ($1,$2,'x','regalo')", [ids.ws, ids.alice]))).rejects.toThrow();
    await expect(as(ids.alice, (c) => c.query("insert into brand_deals (workspace_id,user_id,brand,networks) values ($1,$2,'x','{facebook}')", [ids.ws, ids.alice]))).rejects.toThrow();
    await expect(as(ids.alice, (c) => c.query("insert into content_ideas (workspace_id,user_id,title,status) values ($1,$2,'x','hecho')", [ids.ws, ids.alice]))).rejects.toThrow();
    await expect(as(ids.alice, (c) => c.query("insert into tracking_links (workspace_id,user_id,post_id,code,dest_kind,dest_value) values ($1,$2,$3,'ABC','url','https://x.com')", [ids.ws, ids.alice, ids.bPost]))).rejects.toThrow();
  });

  it("enlace público: anon solo cuenta el clic con el código (y no puede leer la tabla)", async () => {
    const r = await as(null, (c) => c.query("select * from track_link_click('ABC2345')"));
    expect(r.rows).toEqual([{ dest_kind: "whatsapp", dest_value: "34600112233", code: "abc2345" }]);
    await as(null, (c) => c.query("select * from track_link_click('abc2345')"));
    expect((await as(null, (c) => c.query("select * from track_link_click('nooo999')"))).rows).toEqual([]);
    expect((await as(null, (c) => c.query("select * from track_link_click('x'' or 1=1')"))).rows).toEqual([]);
    // as() deshace: los clics anteriores no quedan. Uno confirmado como anon:
    await q("begin"); await q("set local role anon"); await q("select track_link_click('abc2345')"); await q("commit");
    expect((await q("select clicks from tracking_links where code='abc2345'")).rows[0].clicks).toBe("1");
    await expect(as(null, (c) => c.query("select * from tracking_links"))).rejects.toThrow();
    await expect(as(null, (c) => c.query("select * from post_attribution($1)", [ids.ws]))).rejects.toThrow();
  });

  it("atribución: pedidos y euros por publicación (sin cancelados) y solo del propio espacio", async () => {
    const mk = async (status: string, price: number, date = "2026-12-02") => {
      const o = (await q("insert into orders (workspace_id,user_id,business_id,order_date,status,source_post_id) values ($1,$2,$3,$4,$5,$6) returning id", [ids.ws, ids.alice, ids.biz, date, status, ids.post])).rows[0].id;
      await q("insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) values ($1,$2,$3,'Taza',1,$4)", [ids.ws, ids.alice, o, price]);
    };
    await mk("enviado", 2500); await mk("sin_hacer", 1990); await mk("cancelado", 9999); await mk("enviado", 1000, "2026-10-01");
    const all = (await as(ids.alice, (c) => c.query("select post_id, orders_count::int, revenue_cents::int from post_attribution($1)", [ids.ws]))).rows;
    expect(all).toEqual([{ post_id: ids.post, orders_count: 3, revenue_cents: 5490 }]);
    const dec = (await as(ids.alice, (c) => c.query("select orders_count::int, revenue_cents::int from post_attribution($1,'2026-12-01','2026-12-31')", [ids.ws]))).rows;
    expect(dec).toEqual([{ orders_count: 2, revenue_cents: 4490 }]);
    expect((await as(ids.bob, (c) => c.query("select * from post_attribution($1)", [ids.ws]))).rows).toEqual([]);
    // Borrar la publicación deja el pedido sin atribución (no lo borra).
    await q("delete from tracking_links where post_id=$1", [ids.post]);
    await q("delete from brand_deal_deliverables where post_id=$1", [ids.post]);
    await q("delete from social_posts where id=$1", [ids.post]);
    expect((await q("select count(*)::int n from orders where workspace_id=$1 and source_post_id is null", [ids.ws])).rows[0].n).toBe(5);
  });

  it("racha: crear ideas y colaboraciones y programar cuentan como actividad", async () => {
    await q("insert into content_ideas (workspace_id,user_id,title,created_at,updated_at) values ($1,$2,'Vieja','2026-11-20 10:00+01','2026-11-20 10:00+01')", [ids.ws, ids.alice]);
    await q("insert into brand_deals (workspace_id,user_id,brand,created_at) values ($1,$2,'Antigua','2026-11-21 10:00+01')", [ids.ws, ids.alice]);
    const p = (await q("insert into social_posts (workspace_id,user_id,title,created_at) values ($1,$2,'Prog','2026-11-01 10:00+01') returning id", [ids.ws, ids.alice])).rows[0].id;
    await q("update social_posts set status='programada' where id=$1", [p]);
    await q("alter table social_posts disable trigger social_posts_set_updated_at");
    await q("update social_posts set updated_at='2026-11-22 10:00+01' where id=$1", [p]);
    await q("alter table social_posts enable trigger social_posts_set_updated_at");
    const days = (await as(ids.alice, (c) => c.query("select day::text from ruta_activity_days($1,$2,'2026-11-15','Europe/Madrid')", [ids.ws, ids.alice]))).rows.map((r) => r.day);
    expect(days).toEqual(expect.arrayContaining(["2026-11-20", "2026-11-21", "2026-11-22"]));
    expect((await as(ids.bob, (c) => c.query("select day::text from ruta_activity_days($1,$2,'2026-11-15','Europe/Madrid')", [ids.ws, ids.alice]))).rows).toEqual([]);
  });
});
