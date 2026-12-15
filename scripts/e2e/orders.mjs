// Pedidos: «Nuevo pedido» (borrador, guardar y destacar), «Marcar como pagado», «Añadir cobro» y vista «Quién me debe».
// Uso: USER_ID=<uuid> BIZ=<uuid> node scripts/e2e/orders.mjs  (con scripts/e2e/up.sh levantado)
import { chromium } from "playwright-core";
import { sessionCookie } from "./session.mjs";

const base = "http://localhost:3100";
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "es-ES" });
await ctx.addCookies([sessionCookie(process.env.USER_ID)]);
const page = await ctx.newPage();
page.on("dialog", (d) => d.accept());
const ok = (cond, msg) => { if (!cond) { console.error("FALLO:", msg); process.exit(1); } console.log("OK", msg); };
const url = `${base}/negocios/${process.env.BIZ}/pedidos`;

await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.goto(url, { waitUntil: "networkidle" });

// Borrador: escribir, cerrar y volver a abrir.
await page.getByRole("button", { name: "Nuevo pedido" }).last().click();
await page.locator("#o-customer").fill("Cliente E2E");
await page.getByRole("button", { name: "Cerrar" }).first().click();
await page.getByRole("button", { name: "Nuevo pedido" }).last().click();
ok(await page.getByText("Borrador recuperado").isVisible(), "el borrador se recupera");
ok((await page.locator("#o-customer").inputValue()) === "Cliente E2E", "con el cliente escrito");

// Guardar y ver el pedido destacado.
await page.getByLabel("Producto de la línea 1").fill("Sudadera");
await page.locator('input[inputmode="decimal"]').first().fill("25");
await page.getByRole("button", { name: "Guardar pedido" }).click();
await page.waitForURL(/nuevo=/);
await page.waitForLoadState("networkidle");
const id = new URL(page.url()).searchParams.get("nuevo");
const row = page.locator(`#pedido-${id}`);
ok(await row.isVisible(), "el pedido nuevo aparece en la lista");
ok((await row.getAttribute("class")).includes("ring-accent"), "y está destacado");
// El estado de pago es un botón con menú (Marcar como pagado / Apuntar otro cobro / Marcar no pagado).
const payOf = (r) => r.locator("[data-pay]").getAttribute("data-pay");
const payMenu = async (r, item) => { await r.locator("[data-pay]").click(); await page.getByRole("menuitem", { name: item }).click(); };
ok(await payOf(row) === "pending", "nace pendiente de cobro");

// Añadir cobro parcial y luego marcar como pagado.
await payMenu(row, "Apuntar otro cobro");
await page.getByLabel("Importe (€)").fill("10");
await page.getByRole("button", { name: /^Apuntar 10,00/ }).click();
await page.waitForTimeout(1500);
ok(await payOf(row) === "partial", "cobro parcial → «Pago parcial»");
ok(await row.getByText("Falta cobrar 15,00 €").isVisible(), "pendiente calculado (15 €)");
await payMenu(row, "Marcar como pagado");
await page.waitForTimeout(1500);
ok(await payOf(row) === "paid", "«Marcar como pagado» → Pagado");
await payMenu(row, "Marcar no pagado");
await page.waitForTimeout(1500);
ok(await payOf(row) === "pending" && await row.getByText("Falta cobrar 25,00 €").isVisible(), "de Pagado a no pagado → Pendiente (se quitan los cobros)");
await page.getByRole("button", { name: "Deshacer" }).click();
await page.waitForTimeout(1500);
ok(await payOf(row) === "paid", "«Deshacer» lo deja pagado otra vez");
await payMenu(row, "Marcar no pagado");
await page.waitForTimeout(1200);
await payMenu(row, "Marcar como pagado");
await page.waitForTimeout(1500);
ok(await payOf(row) === "paid", "y de Pendiente a Pagado con el mismo menú");

// Pedido de la web: sale pagado solo; «No pagado» se respeta y «Deshacer» lo deja pagado.
await page.goto(url, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Nuevo pedido" }).last().click();
await page.locator("#o-customer").fill("Cliente web");
await page.locator("#o-channel").fill("Tienda web");
ok(await page.getByText("Si el canal es «web», el pedido sale como pagado solo.").isVisible(), "el formulario lo avisa");
await page.getByLabel("Producto de la línea 1").fill("Camiseta");
await page.locator('input[inputmode="decimal"]').first().fill("19,90");
await page.getByRole("button", { name: "Guardar pedido" }).click();
await page.waitForURL(/nuevo=/);
await page.waitForLoadState("networkidle");
const webRow = page.locator(`#pedido-${new URL(page.url()).searchParams.get("nuevo")}`);
ok(await payOf(webRow) === "paid", "el pedido de la web nace pagado");
await payMenu(webRow, "Marcar no pagado");
await page.waitForTimeout(1500);
await page.reload({ waitUntil: "networkidle" });
ok(await payOf(webRow) === "pending", "si lo marcas «no pagado», se queda así");
await payMenu(webRow, "Marcar como pagado");
await page.waitForTimeout(1500);
ok(await payOf(webRow) === "paid", "y se puede volver a marcar pagado");

// Quién me debe.
await page.goto(`${url}?vista=deudas`, { waitUntil: "networkidle" });
ok(await page.getByRole("heading", { name: /Quién me debe|Nadie te debe/ }).first().isVisible(), "vista «Quién me debe»");
const reclaim = page.getByRole("button", { name: "Crear tarea para reclamar" }).first();
if (await reclaim.count()) { await reclaim.click(); await page.waitForTimeout(1500); ok(await page.getByText("Tarea creada · ver").first().isVisible(), "tarea para reclamar creada"); }

// Sin desplazamiento horizontal.
ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "sin scroll horizontal en móvil");
await browser.close();
