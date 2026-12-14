// Uso: node render.mjs <carpeta> [ancho=390] [alto=844] — captura cada NNN-*.html en NNN-*.jpg y crea hoja.jpg.
import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../../../package.json", import.meta.url).pathname)("playwright-core");
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const dir = path.resolve(process.argv[2]); const w = +(process.argv[3] ?? 390), h = +(process.argv[4] ?? 844);
const files = fs.readdirSync(dir).filter(f => /^\d+.*\.html$/.test(f)).sort();
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const errors = [];
p.on("pageerror", e => errors.push(String(e)));
for (const f of files) {
  await p.goto("file://" + path.join(dir, f)); await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(dir, f.replace(/\.html$/, ".jpg")), type: "jpeg", quality: 78 });
}
await b.close();
execFileSync("python3", [path.join(path.dirname(new URL(import.meta.url).pathname), "hoja.py"), dir], { stdio: "inherit" });
console.log(files.length, "capturas", errors.length ? "errores: " + errors.join(" | ") : "sin errores");
