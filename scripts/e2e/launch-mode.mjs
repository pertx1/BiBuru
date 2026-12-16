// Modo de lanzamiento para los e2e (sin pasar por /lanzamiento). La app levantada con up.sh lo lee al momento (LAUNCH_CACHE_MS=0).
//   off       → «Todo incluido» (lo de antes de «sin Stripe»): sin límites para nadie.
//   prelaunch → planes aplicados, sin pagar (por defecto en producción, con o sin clave de Stripe).
//   live      → «Lanzar ahora»: se cobra si el servidor tiene STRIPE_SECRET_KEY.
// `stripe` = ¿el servidor tiene STRIPE_SECRET_KEY? (copia en billing_settings.live, como hacen migrate.mjs y syncBillingSettings).
// Uso desde la línea de órdenes: node scripts/e2e/launch-mode.mjs prelaunch [stripe] [AAAA-MM-DDTHH:MM+01:00]
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const psql = (s) => execFileSync("psql", ["-h", "localhost", "-U", "postgres", "-d", process.env.E2E_DB ?? "biburu_test", "-Atc", s], { env: { ...process.env, PGPASSWORD: "postgres" } }).toString().trim();

/** Pone el modo (y la fecha) y devuelve la fase que ve la base de datos. */
export function setLaunchMode(mode, { stripe = false, launchAt = null } = {}) {
  if (!["off", "prelaunch", "live"].includes(mode)) throw new Error(`modo desconocido: ${mode}`);
  const at = launchAt ? `'${String(launchAt).replace(/'/g, "")}'::timestamptz` : "null";
  psql(`update billing_settings set mode = '${mode}', launch_at = ${at}, owner_list = true, live = ${stripe ? "true" : "false"}`);
  return psql("select billing_phase()");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [mode = "prelaunch", stripe, at] = process.argv.slice(2);
  console.log("fase:", setLaunchMode(mode, { stripe: stripe === "stripe", launchAt: at ?? null }));
}

/**
 * Igual, pero desde el panel del dueño (/lanzamiento → Modo → Guardar), que además regenera las landings (ISR de 5 min).
 * `page` = sesión del dueño. Úsalo cuando el e2e mira landings o /precios después de cambiar de modo.
 */
export async function setLaunchModeViaPanel(page, base, mode, { stripe = false } = {}) {
  psql(`update billing_settings set owner_list = true, live = ${stripe ? "true" : "false"}`);
  await page.goto(`${base}/lanzamiento`, { waitUntil: "load" });
  await page.locator(`input[name="mode"][value="${mode}"]`).check();
  await page.getByRole("button", { name: "Guardar" }).click();
  await page.getByRole("status").filter({ hasText: /Guardado/ }).first().waitFor({ timeout: 10000 });
  return psql("select billing_phase()");
}
