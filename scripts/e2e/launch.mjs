// Prelanzamiento y lista de espera en la app real, con capturas móviles (390×844, 2x).
// Uso (app levantada con up.sh y OWNER_EMAILS=dueno@example.com; yo@example.com es una cuenta normal):
//   MODE=prelaunch SHOTS=<carpeta> node scripts/e2e/launch.mjs
//     dueño: panel /lanzamiento (fecha), cuenta normal: banda, muro con «Apúntate», /planes; público: /lista con invitación,
//     franja de las landings y /precios «Disponible el…»; el puesto sube 5 por invitación; CSV del dueño.
//   MODE=live SHOTS=<carpeta> node scripts/e2e/launch.mjs   (servidor con STRIPE_SECRET_KEY y precios, ver billing-trial.mjs)
//     el dueño pulsa «Lanzar ahora» → la cuenta normal ya ve los botones de pago y desaparecen banda y franja.
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { sessionCookie } from "./session.mjs";
import { setLaunchMode } from "./launch-mode.mjs";

const MODE = process.env.MODE ?? "prelaunch";
const base = process.env.BASE ?? "http://localhost:3100";
const shots = process.env.SHOTS ?? "/tmp/launch-shots";
mkdirSync(shots, { recursive: true });
const sql = (q) => execSync(`psql -h localhost -U postgres -d biburu_test -Atc "${q.replace(/"/g, '\\"')}"`, { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();
const uid = (email) => sql(`select id from auth.users where email='${email}'`);
const fail = (m) => { console.error("FALLO:", m); process.exitCode = 1; };
const ok = (c, m) => (c ? console.log("ok:", m) : fail(m));

sql("insert into auth.users (email) values ('dueno@example.com') on conflict do nothing");
sql(`update profiles set onboarded_at = coalesce(onboarded_at, now()), onboarding = coalesce(onboarding, '{}'::jsonb) || '{"tour_done": true}'::jsonb`);
sql(`update billing_settings set owner_ids = array[(select id from auth.users where email='dueno@example.com')]`);

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
async function as(email) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", colorScheme: "light" });
  if (email) await ctx.addCookies([sessionCookie(uid(email), email)]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => fail(`error de página (${email ?? "público"}): ${e.message}`));
  return page;
}
let n = 0;
async function shot(page, name, path, { full = false } = {}) {
  if (path) await page.goto(base + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) fail(`${name}: desplazamiento horizontal de ${overflow}px`);
  const file = `${shots}/${MODE}-${String(++n).padStart(2, "0")}-${name}.png`;
  await page.screenshot({ path: file, fullPage: full });
  console.log("captura", file);
}
const text = (page) => page.evaluate(() => document.body.innerText);
const madrid = (d) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

const dueno = await as("dueno@example.com");
const yo = await as("yo@example.com");
const YO = uid("yo@example.com");

if (MODE === "prelaunch") {
  // Punto de partida: prelanzamiento sin fecha, lista con 10 personas ya apuntadas.
  sql("delete from waitlist");
  ok(setLaunchMode("prelaunch") === "prelaunch", "la base de datos ve prelanzamiento");
  sql("select waitlist_join('previa' || g || '@example.com', null, null, 'tiktok', null, null, null) from generate_series(1, 10) g");

  // ---- Dueño: panel, fecha dentro de 10 días a las 12:00 (Madrid). Nada cambia en su barra ni en Inicio.
  await shot(dueno, "panel-antes", "/lanzamiento");
  ok((await text(dueno)).includes("Prelanzamiento: los planes se aplican"), "panel: estado actual");
  ok(/Clave de Stripe:\s*sin poner/.test(await text(dueno)), "panel: la clave de Stripe, sin su valor");
  const day = new Date(Date.now() + 10 * 86400_000);
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(day);
  await dueno.fill("#launch-date", iso);
  await dueno.fill("#launch-time", "12:00");
  await dueno.getByRole("button", { name: "Guardar" }).click();
  await dueno.getByRole("status").filter({ hasText: /Guardado/ }).first().waitFor({ timeout: 10000 }).catch(() => {});
  const saved = sql("select to_char(launch_at at time zone 'Europe/Madrid', 'YYYY-MM-DD HH24:MI') from billing_settings");
  ok(saved === `${iso} 12:00`, `fecha guardada en hora de Madrid (${saved})`);
  ok(sql("select mode from billing_settings") === "prelaunch", "el modo sigue en prelanzamiento");
  await shot(dueno, "inicio-dueno", "/");
  ok(!(await dueno.getByRole("complementary", { name: "Lanzamiento" }).count()), "el dueño no ve la banda");
  await shot(dueno, "planes-dueno", "/planes");
  ok(!(await text(dueno)).includes("Apúntate y consigue precio fundador"), "el dueño no ve «Apúntate»");

  // ---- Cuenta normal: banda, muro de pago con la lista (un toque) y /planes con «Disponible el…».
  await shot(yo, "inicio-banda", "/");
  const band = yo.getByRole("complementary", { name: "Lanzamiento" });
  ok(await band.count() === 1, "banda de la cuenta atrás en la app");
  ok(/Lanzamos en/.test(await band.innerText()), "la banda cuenta hacia atrás");
  await shot(yo, "muro-ia", "/ajustes#ia");
  const wall = await text(yo);
  ok(wall.includes(`Lanzamos el ${madrid(day)}`) && wall.includes("Hasta entonces no se puede pagar"), "muro de pago: fecha y sin pagar");
  ok(!(await yo.locator('#ia a[href^="/planes"]').count()), "muro de pago: sin enlace a pagar en prelanzamiento");
  await yo.locator("#ia").getByRole("button", { name: /Apúntate y consigue precio fundador/ }).click();
  await yo.locator("#ia").getByText(/En la lista: nº/).waitFor({ timeout: 10000 });
  const mine = sql(`select code || '|' || coalesce(source,'') from waitlist where user_id='${YO}'`);
  ok(/^[a-z0-9]{8}\|app$/.test(mine), `apuntada con un toque y con su cuenta (${mine})`);
  const code = mine.split("|")[0];
  ok((await yo.locator("#ia").innerText()).includes("nº 11"), "su puesto: nº 11");
  await shot(yo, "muro-ia-apuntada");
  await shot(yo, "planes-prelanzamiento", "/planes");
  const planes = await text(yo);
  ok(planes.includes(`Disponible el ${madrid(day)}`), "/planes: «Disponible el dd/mm/aaaa» en los de pago");
  ok(!(await yo.getByRole("button", { name: /Empezar|Probar|15 días/ }).count()), "/planes: ningún botón de pago");

  // ---- Público: /lista con la invitación de yo, franja en las landings y /precios.
  const pub = await as(null);
  await shot(pub, "lista-invitada", `/lista?ref=${code}&utm_source=instagram`);
  await pub.fill("#wl-email", "Amiga@Example.com");
  await pub.waitForTimeout(2200);                                 // tiempo mínimo anti-bots
  await pub.getByRole("button", { name: "Apuntarme a la lista" }).click();
  await pub.getByText("¡Estás dentro!").waitFor({ timeout: 10000 });
  ok(/Eres el nº 12 de 12/.test(await text(pub)), "confirmación «Eres el nº 12 de 12»");
  await shot(pub, "lista-dentro", null, { full: true });
  ok(sql(`select r.code from waitlist w join waitlist r on r.id = w.referrer_id where w.email='amiga@example.com'`) === code, "la invitada cuenta para yo");
  ok(sql("select source from waitlist where email='amiga@example.com'") === "instagram", "origen (utm_source) guardado");
  // Repetir el correo no revela el puesto.
  const pub2 = await as(null);
  await pub2.goto(base + "/lista", { waitUntil: "load" });
  await pub2.fill("#wl-email", "amiga@example.com");
  await pub2.waitForTimeout(2200);
  await pub2.getByRole("button", { name: "Apuntarme a la lista" }).click();
  await pub2.getByText("Ya estabas en la lista").waitFor({ timeout: 10000 });
  ok(!/nº \d/.test(await text(pub2)), "correo repetido: no enseña el puesto");
  // Bot: campo trampa relleno = no se guarda.
  await pub2.goto(base + "/lista", { waitUntil: "load" });
  await pub2.fill("#wl-email", "bot@example.com");
  await pub2.evaluate(() => { document.getElementById("wl-web").value = "spam"; });
  await pub2.waitForTimeout(2200);
  await pub2.getByRole("button", { name: "Apuntarme a la lista" }).click();
  await pub2.waitForTimeout(1500);
  ok(sql("select count(*) from waitlist where email='bot@example.com'") === "0", "campo trampa: no se apunta");
  // El puesto de yo sube 5: 11 → 6.
  await shot(yo, "banda-sube", "/");
  ok(/nº 6\b/.test(await yo.getByRole("complementary", { name: "Lanzamiento" }).innerText()), "una invitación sube 5 puestos (11 → 6)");
  await shot(yo, "mi-puesto", `/lista?yo=${code}`);
  ok(/Eres el nº 6 de 12/.test(await text(yo)) && /1 persona se ha apuntado/.test(await text(yo)), "/lista?yo=: puesto e invitadas");

  for (const [name, path] of [["conoce", "/conoce"], ["precios", "/precios"], ["vende", "/vende"], ["marcas", "/marcas"], ["test", "/test"], ["calculadoras", "/calculadoras"]]) {
    await shot(pub, `landing-${name}`, path);
    const t = await text(pub);
    ok(/Lanzamos en/.test(t), `${path}: franja con la cuenta atrás`);
    ok(!/\d+ personas apuntadas/.test(t), `${path}: sin número de apuntadas (< 50)`);
  }
  ok((await text(pub)).length > 0 && /Disponible el/.test(await (async () => { await pub.goto(base + "/precios"); return text(pub); })()), "/precios: «Disponible el…»");
  // Sin JavaScript la franja se ve igual (texto fijo).
  const nojs = await (await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })).newPage();
  await nojs.goto(base + "/conoce");
  ok(/Lanzamos el \d\d\/\d\d\/\d{4}|Lanzamos en/.test(await nojs.evaluate(() => document.body.innerText)), "sin JS: la franja enseña la fecha");

  // ---- Dueño: cifras y CSV.
  await shot(dueno, "panel-lista", "/lanzamiento", { full: true });
  const panel = await text(dueno);
  ok(/Apuntadas\s*12/.test(panel), "panel: 12 apuntadas");
  ok(/tiktok\s*10/.test(panel) && /instagram\s*1/.test(panel) && /app\s*1/.test(panel), "panel: por origen");
  ok(panel.includes("yo@example.com"), "panel: quién invita más");
  const csv = await dueno.evaluate(async () => (await fetch("/lanzamiento/csv")).text());
  ok(csv.split("\n").length >= 13 && csv.includes("amiga@example.com") && csv.includes(code), "CSV con todas las apuntadas");
  const csvYo = await yo.evaluate(async () => (await fetch("/lanzamiento/csv", { redirect: "manual" })).status);
  ok(csvYo !== 200, `CSV: una cuenta normal no lo descarga (${csvYo})`);
  const panelYo = await yo.goto(base + "/lanzamiento");
  ok(!yo.url().endsWith("/lanzamiento") || panelYo?.status() !== 200, "panel: una cuenta normal no entra");
}

if (MODE === "live") {
  // El servidor tiene la clave de Stripe (billing-trial.mjs): el dueño lanza desde el panel.
  setLaunchMode("prelaunch", { stripe: true, launchAt: new Date(Date.now() + 5 * 86400_000).toISOString() });
  await shot(dueno, "panel-con-clave", "/lanzamiento");
  ok(/Clave de Stripe: puesta/.test(await text(dueno)), "panel: clave puesta (sin el valor)");
  ok(!(await text(dueno)).includes("sk_"), "panel: nunca enseña la clave");
  await dueno.getByRole("button", { name: "Lanzar ahora" }).click();
  await dueno.getByRole("alertdialog", { name: "Confirmar lanzamiento" }).waitFor();
  await shot(dueno, "lanzar-confirmar");
  await dueno.getByRole("button", { name: "Sí, lanzar" }).click();
  await dueno.waitForTimeout(2500);
  ok(sql("select mode || '|' || billing_phase() from billing_settings") === "live|live", "«Lanzar ahora»: fase lanzada");
  await shot(dueno, "panel-lanzado", "/lanzamiento");
  ok((await text(dueno)).includes("Lanzado: se puede pagar"), "panel: lanzado");
  await shot(yo, "inicio-sin-banda", "/");
  ok(!(await yo.getByRole("complementary", { name: "Lanzamiento" }).count()), "lanzado: sin banda");
  await shot(yo, "planes-lanzado", "/planes");
  ok(!(await text(yo)).includes("Disponible el"), "/planes: ya no dice «Disponible el…»");
  ok(await yo.getByRole("button", { name: /15 días gratis|Empezar/ }).count() > 0, "/planes: botones de pago");
  const pub = await as(null);
  await shot(pub, "conoce-lanzado", "/conoce");
  ok(!/Lanzamos en|Lanzamos el/.test(await text(pub)), "landings: sin franja tras lanzar");
  await shot(pub, "lista-lanzado", "/lista");
  ok((await text(pub)).includes("Ya hemos lanzado"), "/lista: «Ya hemos lanzado»");
}

await browser.close();
