// Crear (ideas, colaboraciones y atribución) en la app real. Uso (con la app levantada por up.sh):
//   MODE=cuenta USER_ID=<uuid> OUT=<carpeta> node scripts/e2e/creator.mjs   (cuenta normal, plan gratis: OWNER_EMAILS=otro; pone el modo «prelanzamiento», sin Stripe)
//   MODE=dueno  USER_ID=<uuid> OUT=<carpeta> node scripts/e2e/creator.mjs   (dueño: plan Max, atribución)
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";

const BASE = "http://localhost:3100";
const OUT = process.env.OUT ?? "/tmp/creator-shots";
const MODE = process.env.MODE ?? "cuenta";
mkdirSync(OUT, { recursive: true });
if (MODE === "cuenta") setLaunchMode("prelaunch");   // planes aplicados sin Stripe (antes hacía falta la clave)
const sql = (s) => execFileSync("psql", ["-h", "localhost", "-U", "postgres", "-d", "biburu_test", "-Atc", s], { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const fail = (m) => { console.error("FALLO:", m); process.exitCode = 1; };
const ok = (cond, m) => (cond ? console.log("OK", m) : fail(m));

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", colorScheme: "light", hasTouch: true, isMobile: true });
await ctx.addCookies([sessionCookie(process.env.USER_ID)]);
const page = await ctx.newPage();
page.on("pageerror", (e) => fail(`error de página: ${e.message}`));
const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${name}.png` }); console.log("captura", name); };
const noHScroll = async (what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `sin scroll horizontal: ${what}`);
const go = async (path) => { await page.goto(BASE + path, { waitUntil: "load" }); await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}); };

if (MODE === "cuenta") {
  // ---------------------------------------------------------------- Contenido con las pestañas de Crear arriba
  await go("/redes");
  ok(await page.getByRole("navigation", { name: "Crear" }).isVisible(), "pestañas de Crear arriba");
  ok(!(await page.getByRole("navigation", { name: "Secciones de Redes" }).count()), "sin pestañas repetidas dentro");
  await noHScroll("contenido"); await shot("01-crear-contenido");

  // ---------------------------------------------------------------- Ideas
  await go("/redes?vista=ideas");
  await noHScroll("ideas vacío"); await shot("02-ideas-vacio");
  await page.getByLabel("Nueva idea").fill("Probar la cafetera nueva en directo");
  await page.getByLabel("Nueva idea").press("Enter");
  await page.getByRole("button", { name: /Probar la cafetera/ }).waitFor();
  ok(sql("select count(*) from content_ideas where title like 'Probar la cafetera%'") === "1", "idea guardada con Enter");
  for (let i = 0; i < 4; i++) sql(`insert into content_ideas (workspace_id,user_id,title,status) select default_workspace_id,user_id,'Idea de prueba ${i}', (array['idea','guion','grabado','idea'])[${i + 1}] from profiles where user_id='${process.env.USER_ID}'`);
  await go("/redes?vista=ideas");
  await shot("03-ideas-lista");
  await page.getByRole("button", { name: /Probar la cafetera/ }).click();
  await page.getByLabel("Gancho (los 2 primeros segundos)").fill("¿Merece la pena una cafetera de 90 €? Lo pruebo contigo.");
  await page.getByLabel("Desarrollo").fill("1. Abro la caja.\n2. Primer café.\n3. Lo comparo con la vieja.");
  await page.getByLabel("Llamada a la acción").fill("Escríbeme «CAFÉ» y te paso el enlace.");
  await page.getByLabel("Formato").selectOption("reel");
  await shot("04-idea-guion");
  await page.getByRole("button", { name: "Pasar a borrador" }).click();
  await page.waitForURL(/abrir=/);
  await page.waitForLoadState("networkidle");
  const post = sql("select post_id from content_ideas where title like 'Probar la cafetera%'");
  ok(post.length === 36, "la idea tiene su borrador");
  ok(sql(`select caption like '¿Merece la pena%Escríbeme «CAFÉ»%' and scheduled_at is not null and status='borrador' from social_posts where id='${post}'`) === "t", "borrador con el texto del guion y fecha");
  ok(sql("select status from content_ideas where title like 'Probar la cafetera%'") === "programado", "la idea pasa a «programado»");
  await shot("05-borrador-desde-idea");
  await go("/redes?vista=ideas");
  await page.locator("summary", { hasText: "Plantillas de" }).click();
  await page.waitForTimeout(300);
  ok(await page.getByRole("button", { name: "Usar plantilla" }).first().isDisabled(), "plantillas bloqueadas en el plan gratis");
  await page.locator("summary", { hasText: "Plantillas de" }).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await noHScroll("plantillas"); await shot("06-plantillas-bloqueadas");

  // ---------------------------------------------------------------- Colaboraciones
  await go("/redes?vista=colaboraciones");
  await noHScroll("colaboraciones vacío"); await shot("07-colab-vacio");
  await page.getByRole("button", { name: "Apuntar la primera" }).click();
  await page.getByLabel("Marca").fill("Café Luna");
  await page.getByLabel("Importe pactado (€)").fill("250");
  await page.getByLabel("Estado").selectOption("entregada");
  await page.getByLabel("Cobro previsto").fill("2026-12-10");
  await page.getByRole("button", { name: "Instagram", exact: true }).click();
  await page.getByLabel("Persona").fill("Marta Ruiz");
  await page.getByLabel("Correo").fill("marta@cafeluna.example");
  await page.getByRole("button", { name: "Apuntar colaboración" }).click();
  await page.getByRole("heading", { name: "Entregables" }).waitFor();
  await page.getByLabel("Tipo").selectOption("reel");
  await page.locator("#cd-dd").fill("2026-12-28");
  await page.getByRole("button", { name: "Añadir entregable" }).click();
  await page.getByText("28/12/2026").first().waitFor();
  ok(sql("select count(*) from brand_deal_deliverables d join social_posts p on p.id=d.post_id where p.title='Café Luna · Reel' and p.status='borrador' and p.scheduled_at is not null") === "1", "el entregable crea su borrador con fecha");
  await shot("08-colab-detalle");
  await page.getByRole("button", { name: "Cerrar" }).click();
  await page.waitForLoadState("networkidle");
  await noHScroll("tablero"); await shot("09-colab-tablero");
  ok(await page.getByText("Me deben las marcas").isVisible(), "«Me deben las marcas» con lo entregado");
  ok(!(await page.getByRole("button", { name: /^Nueva$/ }).count()), "plan gratis: 1 activa, no deja otra");
  ok(await page.getByText(/colaboración activa a la vez/).isVisible(), "muro de pago del límite");
  await page.getByRole("button", { name: "Recordar pago a Café Luna" }).click();
  await page.getByRole("heading", { name: "Recordar pago · Café Luna" }).waitFor();
  const msg = await page.getByLabel("Mensaje (puedes cambiarlo)").inputValue();
  ok(msg.includes("Marta") && msg.includes("el reel") && msg.includes("250,00"), "mensaje para la marca");
  await shot("10-recordar-marca");
  await page.getByRole("button", { name: "Cerrar" }).click();
  // Avanzar: entregada → facturada → cobrada (apunta el cobro y cuenta como ingreso si hay negocio).
  await page.getByRole("button", { name: "Pasar Café Luna a Facturada" }).click();
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Pasar Café Luna a Cobrada" }).click();
  await page.waitForTimeout(1200);
  ok(sql("select status||':'||paid_cents from brand_deals where brand='Café Luna'") === "cobrada:25000", "deslizar/avanzar hasta cobrada apunta el cobro");
  const biz = sql("select business_id from brand_deals where brand='Café Luna'");
  ok(sql("select count(*) from incomes where source='Colaboración' and amount_cents=25000") === (biz ? "1" : "0"), "ingreso solo si tiene negocio");
  await go("/redes?vista=colaboraciones");
  await shot("11-colab-cobrada");

  // ---------------------------------------------------------------- Widget en Inicio y estadísticas (muro)
  sql(`insert into user_ui_prefs (user_id, workspace_id, home_widgets) select user_id, default_workspace_id, '[{"id":"w-collabs","type":"collabs-due","size":"m","settings":{}}]'::jsonb from profiles where user_id='${process.env.USER_ID}' on conflict (user_id, workspace_id) do update set home_widgets=excluded.home_widgets`);
  sql("insert into brand_deals (workspace_id,user_id,brand,amount_cents,status,expected_pay_date) select workspace_id,user_id,'Zapas Norte',18000,'facturada','2026-12-01' from brand_deals where brand='Café Luna'");
  await go("/");
  await shot("12-widget-colaboraciones");
  ok(await page.getByText("Colaboraciones por cobrar").isVisible(), "widget en Inicio");
  await go("/redes?vista=estadisticas");
  await page.locator("#top-sellers").evaluate((el) => el.scrollIntoView({ block: "start" })); await page.evaluate(() => window.scrollBy(0, -90));
  await noHScroll("estadísticas"); await shot("13-estadisticas-muro");
} else {
  // ---------------------------------------------------------------- Dueño: pestañas dentro de /redes y atribución (Max)
  await go("/redes");
  ok(!(await page.getByRole("navigation", { name: "Crear" }).count()), "el dueño no ve las pestañas de arriba");
  ok(await page.getByRole("navigation", { name: "Secciones de Redes" }).isVisible(), "el dueño las ve dentro de Redes");
  await noHScroll("redes dueño"); await shot("14-dueno-redes");
  const post = sql("select id from social_posts where title='Café Luna · Reel'");
  await go(`/redes?abrir=${post}`);
  await page.getByRole("heading", { name: "Ventas" }).scrollIntoViewIfNeeded();
  await page.getByLabel("Teléfono").fill("600 11 22 33");
  await page.getByRole("button", { name: "Crear enlace" }).click();
  await page.getByText(/\/v\/[a-z0-9]{7}/).waitFor();
  const code = sql(`select code from tracking_links where post_id='${post}'`);
  ok(/^[a-z0-9]{7}$/.test(code), "enlace con código creado");
  const r = await fetch(`${BASE}/v/${code}`, { redirect: "manual" });
  ok(r.status === 302 && (r.headers.get("location") ?? "").startsWith("https://wa.me/34600112233?text="), "/v/<código> redirige a WhatsApp sin sesión");
  ok((await fetch(`${BASE}/v/nooo999`, { redirect: "manual" })).status === 404, "código que no existe = 404");
  ok(sql(`select clicks from tracking_links where code='${code}'`) === "1", "cuenta el clic");
  // Un pedido que vino de esa publicación.
  let biz = sql("select id from businesses where not is_general order by created_at limit 1");
  if (!biz) biz = sql(`insert into businesses (workspace_id,user_id,name) select default_workspace_id,user_id,'Tienda de prueba' from profiles where user_id='${process.env.USER_ID}' returning id`).split("\n")[0];
  const o = sql(`insert into orders (workspace_id,user_id,business_id,order_date,status,source_post_id) select workspace_id,user_id,'${biz}',current_date,'enviado','${post}' from social_posts where id='${post}' returning id`).split("\n")[0];
  sql(`insert into order_items (workspace_id,user_id,order_id,product_name,quantity,unit_price_cents) select workspace_id,user_id,id,'Taza',2,1450 from orders where id='${o}'`);
  await go(`/redes?abrir=${post}`);
  await page.getByRole("heading", { name: "Ventas" }).scrollIntoViewIfNeeded();
  ok(await page.getByText(/Esta publicación trajo 1 pedido y 29,00/).isVisible(), "«Esta publicación trajo…» en el detalle");
  await shot("15-publicacion-ventas");
  await go(`/negocios/${biz}/pedidos?abrir=${o}`);
  const sel = page.getByLabel("¿De qué publicación vino? (opcional)");
  await sel.scrollIntoViewIfNeeded();
  ok((await sel.inputValue()) === post, "el pedido muestra de qué publicación vino");
  await shot("16-pedido-origen");
  await go("/redes?vista=estadisticas");
  await page.locator("#top-sellers").evaluate((el) => el.scrollIntoView({ block: "start" })); await page.evaluate(() => window.scrollBy(0, -90));
  ok(await page.getByText("Café Luna · Reel").isVisible(), "«Lo que más vendió» en Estadísticas");
  await shot("17-lo-que-mas-vendio");
  await go("/redes?vista=ideas");
  await page.locator("summary", { hasText: "Plantillas de" }).click();
  await page.getByRole("button", { name: "Usar plantilla" }).first().click();
  await page.getByLabel("Gancho (los 2 primeros segundos)").waitFor();
  ok((await page.getByLabel("Gancho (los 2 primeros segundos)").inputValue()).length > 10, "plantilla de guion (plan Max)");
  await shot("18-plantilla-usada");
}
await browser.close();
