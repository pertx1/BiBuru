// fal.ai falso para e2e del Estudio IA (`AI_STUDIO_TEST_BASE=http://localhost:9900` y `FAL_KEY=fal_e2e`, ignorado en Vercel).
// Imita la API de cola: POST /<modelo> → { request_id, status_url, response_url }; el estado pasa EN COLA → EN CURSO → HECHO
// en tres consultas; el resultado apunta a /files/<id>.(jpg|mp4) en este mismo servidor. GET /__log devuelve las peticiones.
//   - Texto con «FALLA»: el resultado da error 500 (la app devuelve los créditos).
//   - Texto con «RECHAZO»: 422 content_policy_violation (rechazo del proveedor por seguridad).
// Imagen: JPEG de verdad hecho con ffmpeg (degradado); vídeo: MP4 de 2 s (ffmpeg). Sin ffmpeg, cabeceras mínimas.
import http from "node:http";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.FAKE_FAL_PORT ?? 9900);
const BASE = `http://localhost:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "fake-fal-"));
function make(file, args, fallback) {
  try { execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args, join(dir, file)]); return readFileSync(join(dir, file)); }
  catch { return fallback; }
}
const JPG = make("a.jpg", ["-f", "lavfi", "-i", "gradients=s=576x1024:c0=0x1951FC:c1=0xA8C8FF:x0=0:y0=0:x1=576:y1=1024", "-frames:v", "1", "-q:v", "4"],
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]));
const MP4 = make("a.mp4", ["-f", "lavfi", "-i", "testsrc2=s=360x640:d=2:r=15", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
  Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 2, 0, 0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32]));

const jobs = new Map();
const log = [];
let n = 0;

http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const send = (code, obj, type = "application/json") => { res.writeHead(code, { "Content-Type": type }); res.end(type === "application/json" ? JSON.stringify(obj) : obj); };
    const url = new URL(req.url, BASE);
    if (req.method === "GET" && url.pathname === "/__log") return send(200, log);
    if (req.method === "GET" && url.pathname.startsWith("/files/")) {
      const video = url.pathname.endsWith(".mp4");
      return send(200, video ? MP4 : JPG, video ? "video/mp4" : "image/jpeg");
    }
    const key = (req.headers.authorization ?? "").startsWith("Key ");
    if (!key) return send(401, { detail: "Falta la clave" });
    const m = url.pathname.match(/^\/requests\/([^/]+)(\/status)?$/);
    if (req.method === "GET" && m) {
      const job = jobs.get(m[1]);
      if (!job) return send(404, { detail: "no existe" });
      if (m[2]) {
        job.polls++;
        return send(200, { status: job.polls <= 1 ? "IN_QUEUE" : job.polls === 2 ? "IN_PROGRESS" : "COMPLETED", request_id: m[1] });
      }
      if (job.prompt.includes("FALLA")) return send(500, { detail: "Error interno del modelo" });
      if (job.prompt.includes("RECHAZO")) return send(422, { detail: [{ type: "content_policy_violation", msg: "rechazado" }] });
      return send(200, job.video
        ? { video: { url: `${BASE}/files/${m[1]}.mp4`, content_type: "video/mp4" } }
        : { images: [{ url: `${BASE}/files/${m[1]}.jpg`, content_type: "image/jpeg" }], has_nsfw_concepts: [false] });
    }
    if (req.method === "POST") {
      let input = {};
      try { input = JSON.parse(body || "{}"); } catch { return send(400, { detail: "JSON no válido" }); }
      const model = url.pathname.slice(1);
      const id = `req_${++n}`;
      const video = /video|veo|kling|wan|h3/.test(model);
      jobs.set(id, { prompt: String(input.prompt ?? ""), video, polls: 0 });
      log.push({ model, input });
      return send(200, { request_id: id, status_url: `${BASE}/requests/${id}/status`, response_url: `${BASE}/requests/${id}` });
    }
    return send(404, { detail: "ruta desconocida" });
  });
}).listen(PORT, () => console.log(`fal.ai falso en :${PORT}`));
