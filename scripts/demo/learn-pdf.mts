// Aprender: todo el contenido de las lecciones en un PDF para revisarlo (curso → unidad → lección → ejercicios).
// Cada ejercicio con su tipo, enunciado, opciones, la respuesta correcta marcada y la explicación. Índice al principio.
// Uso: npx tsx scripts/demo/learn-pdf.mts [salida.pdf]   (deja también el .html y un .txt al lado)
// Tema BiBuru (Funnel Display/Sans, azul #1951FC), legible en móvil. Chromium de Playwright (/opt/pw-browsers/chromium).
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { COURSES } from "../../src/lib/learn/content/index";
import type { Exercise } from "../../src/lib/learn/types";

const OUT = resolve(process.argv[2] ?? "aprender-contenido.pdf");
mkdirSync(dirname(OUT), { recursive: true });
const root = resolve(import.meta.dirname, "../..");
const font = (f: string) => `data:font/ttf;base64,${readFileSync(resolve(root, "assets/ruta", f)).toString("base64")}`;
const buru = `data:image/webp;base64,${readFileSync(resolve(root, "public/brand/buru-128.webp")).toString("base64")}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 2 });
const KIND: Record<Exercise["kind"], string> = {
  choice: "Elige la respuesta", truefalse: "Verdadero o falso", order: "Ordena los pasos", match: "Empareja",
  fill: "Completa la frase", scenario: "¿Qué harías?", calc: "Calcula",
};

function options(list: string[], answer: number) {
  return `<ol class="opts">${list.map((o, i) => `<li class="${i === answer ? "ok" : ""}">${i === answer ? "✓ " : ""}${esc(o)}</li>`).join("")}</ol>`;
}

function exercise(e: Exercise, n: number) {
  let body = "";
  switch (e.kind) {
    case "choice": body = `<p class="q">${esc(e.prompt)}</p>${options(e.options, e.answer)}`; break;
    case "scenario": body = `<p class="sc">${esc(e.scenario)}</p><p class="q">${esc(e.question)}</p>${options(e.options, e.answer)}`; break;
    case "fill": body = `<p class="q">${esc(e.before)} <span class="gap">${esc(e.options[e.answer])}</span> ${esc(e.after)}</p>${options(e.options, e.answer)}`; break;
    case "truefalse": body = `<p class="q">${esc(e.statement)}</p><p class="ans">✓ ${e.answer ? "Verdadero" : "Falso"}</p>`; break;
    case "order": body = `<p class="q">${esc(e.prompt)}</p><ol class="opts steps">${e.steps.map((s) => `<li class="ok">${esc(s)}</li>`).join("")}</ol>`; break;
    case "match": body = `<p class="q">${esc(e.prompt)}</p><ul class="opts pairs">${e.pairs.map(([l, r]) => `<li class="ok"><b>${esc(l)}</b> → ${esc(r)}</li>`).join("")}</ul>`; break;
    case "calc": body = `<p class="q">${esc(e.prompt)}</p><p class="ans">✓ ${num(e.answer)}${e.unit ? ` ${e.unit}` : ""}${e.tolerance ? ` <small>(±${num(e.tolerance)})</small>` : ""}</p>${e.hint ? `<p class="hint">Pista: ${esc(e.hint)}</p>` : ""}`; break;
  }
  return `<article class="ex"><header><span class="n">${n}</span><span class="kind">${KIND[e.kind]}</span><code>${e.id}</code></header>${body}<p class="why"><b>Explicación:</b> ${esc(e.explain)}</p></article>`;
}

const totals = COURSES.reduce((a, c) => { for (const u of c.units) { a.u++; for (const l of u.lessons) { a.l++; a.e += l.exercises.length; } } return a; }, { u: 0, l: 0, e: 0 });
const toc = COURSES.map((c) => `<li><a href="#c-${c.id}"><b>${esc(c.title)}</b></a><ol>${c.units.map((u) => `<li><a href="#u-${u.id}">${esc(u.title)}</a> <span class="mut">· ${u.lessons.map((l) => esc(l.title)).join(" · ")}</span></li>`).join("")}</ol></li>`).join("");
const body = COURSES.map((c) => `
  <section class="course" id="c-${c.id}">
    <p class="kicker">Curso${c.family ? ` · ${c.family === "shop" ? "Vender productos" : c.family === "services" ? "Servicios" : "Crear contenido"}` : " · Para todos"}</p>
    <h1>${esc(c.title)}</h1><p class="lead">${esc(c.description)}</p>
    ${c.units.map((u, ui) => `
      <section class="unit" id="u-${u.id}">
        <div class="unit-head"><p class="kicker">Unidad ${ui + 1}</p><h2>${esc(u.title)}</h2><p>${esc(u.summary)}</p></div>
        ${u.lessons.map((l, li) => `
          <section class="lesson"><h3><span class="mut">Lección ${li + 1} ·</span> ${esc(l.title)} <code>${l.id}</code></h3>
          <p class="goal"><b>Objetivo:</b> ${esc(u.summary)} En esta lección: ${esc(l.title.charAt(0).toLowerCase() + l.title.slice(1))}.</p>
          ${l.exercises.map((e, i) => exercise(e, i + 1)).join("")}</section>`).join("")}
      </section>`).join("")}
  </section>`).join("");

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aprender · contenido de las lecciones</title><style>
@font-face { font-family: "Funnel Display"; src: url(${font("FunnelDisplay-600.ttf")}); font-weight: 600; }
@font-face { font-family: "Funnel Sans"; src: url(${font("FunnelSans-400.ttf")}); font-weight: 400; }
@font-face { font-family: "Funnel Sans"; src: url(${font("FunnelSans-600.ttf")}); font-weight: 600 700; }
:root { --ink: #0b1530; --mut: #55607a; --blue: #1951fc; --soft: #eaf0ff; --good: #127a3f; --good-soft: #e3f5ea; --line: #d9e1f2; }
* { box-sizing: border-box; }
body { margin: 0; padding: 0 16px; font: 15px/1.5 "Funnel Sans", system-ui, sans-serif; color: var(--ink); background: #fff; }
main { max-width: 720px; margin: 0 auto; }
h1, h2, h3 { font-family: "Funnel Display", "Funnel Sans", sans-serif; font-weight: 600; line-height: 1.15; margin: 0; }
h1 { font-size: 30px; } h2 { font-size: 22px; } h3 { font-size: 18px; margin: 28px 0 6px; }
a { color: var(--blue); text-decoration: none; }
code { font: 11px ui-monospace, monospace; color: var(--mut); background: #f3f5fa; padding: 1px 5px; border-radius: 6px; }
.mut { color: var(--mut); font-weight: 400; }
.kicker { margin: 0 0 4px; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--blue); }
.cover { min-height: 80vh; break-after: page; display: flex; flex-direction: column; justify-content: center; gap: 12px; }
.cover img { width: 96px; height: 96px; }
.cover h1 { font-size: 40px; } .lead { color: var(--mut); margin: 6px 0 0; }
.stats { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.stats span { background: var(--soft); color: var(--blue); border-radius: 999px; padding: 4px 12px; font-weight: 600; font-size: 13px; }
.toc { break-after: page; } .toc ol { padding-left: 20px; } .toc > ol > li { margin: 10px 0; } .toc li li { margin: 3px 0; font-size: 14px; }
.course { break-before: page; padding-top: 8px; }
.unit { margin-top: 28px; }
.unit-head { background: linear-gradient(135deg, #3b8bff, var(--blue)); color: #fff; border-radius: 20px; padding: 16px 18px; break-inside: avoid; }
.unit-head .kicker { color: rgba(255,255,255,.8); } .unit-head p { margin: 4px 0 0; color: rgba(255,255,255,.9); }
.goal { margin: 0 0 10px; color: var(--mut); font-size: 14px; }
.ex { border: 1px solid var(--line); border-radius: 16px; padding: 12px 14px; margin: 10px 0; break-inside: avoid; }
.ex header { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.ex .n { display: inline-flex; width: 24px; height: 24px; border-radius: 999px; align-items: center; justify-content: center; background: var(--blue); color: #fff; font-size: 12px; font-weight: 700; }
.ex .kind { font-weight: 600; color: var(--blue); font-size: 13px; flex: 1; }
.q { margin: 4px 0; font-weight: 600; } .sc { margin: 4px 0; padding: 8px 10px; background: #f6f8fd; border-radius: 12px; }
.gap { background: var(--soft); color: var(--blue); border-radius: 6px; padding: 0 6px; }
.opts { margin: 6px 0; padding-left: 22px; } .opts li { margin: 2px 0; padding: 2px 6px; border-radius: 8px; }
.opts li.ok, .ans { background: var(--good-soft); color: var(--good); font-weight: 600; }
.steps li.ok, .pairs li.ok { background: none; color: var(--ink); font-weight: 400; } .pairs { list-style: none; padding-left: 4px; }
.ans { display: inline-block; padding: 2px 10px; border-radius: 8px; margin: 4px 0; }
.hint { margin: 2px 0; color: var(--mut); font-size: 14px; }
.why { margin: 8px 0 0; font-size: 14px; color: #2b3550; }
@page { size: A4; margin: 16mm 14mm; }
@media print { body { padding: 0; } }
</style></head><body><main>
<section class="cover"><img src="${buru}" alt=""><p class="kicker">BiBuru · Aprender</p><h1>Contenido de las lecciones</h1>
<p class="lead">Todos los cursos con cada ejercicio, su respuesta correcta marcada en verde y la explicación que ve la persona al fallar. Para revisar el texto.</p>
<div class="stats"><span>${COURSES.length} cursos</span><span>${totals.u} unidades</span><span>${totals.l} lecciones</span><span>${totals.e} ejercicios</span></div>
<p class="lead">Generado el ${new Date().toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })} desde <code>src/lib/learn/content</code>. Los importes son de ejemplo.</p></section>
<section class="toc"><h2>Índice</h2><ol>${toc}</ol></section>
${body}
</main></body></html>`;

const htmlPath = OUT.replace(/\.pdf$/, ".html");
writeFileSync(htmlPath, html);
// Texto plano (para revisar con grep/diff).
writeFileSync(OUT.replace(/\.pdf$/, ".txt"), COURSES.map((c) => `# ${c.title}\n` + c.units.map((u) => `## ${u.title} — ${u.summary}\n` + u.lessons.map((l) => `### ${l.id} ${l.title}\n` + l.exercises.map((e) => `- [${e.id} ${e.kind}] ${JSON.stringify({ ...e, id: undefined, kind: undefined, explain: undefined })}\n  → ${e.explain}`).join("\n")).join("\n")).join("\n")).join("\n\n"));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/opt/pw-browsers/chromium" });
const page = await browser.newPage();
await page.goto(`file://${htmlPath}`, { waitUntil: "load" });
await page.pdf({ path: OUT, format: "A4", printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;font:9px sans-serif;color:#55607a;text-align:center">BiBuru · Aprender · <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
  margin: { top: "14mm", bottom: "16mm", left: "12mm", right: "12mm" } });
await browser.close();
console.log(`PDF: ${OUT}\nHTML: ${htmlPath}`);
