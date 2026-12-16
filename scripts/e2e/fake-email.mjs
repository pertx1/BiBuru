// Resend falso para e2e (`EMAIL_TEST_BASE=http://localhost:9900`, ignorado en Vercel). Responde como POST /emails de Resend
// y guarda cada correo (GET /__log los devuelve; DELETE /__log los borra). No sale nada de la máquina.
import http from "node:http";

const PORT = Number(process.env.FAKE_EMAIL_PORT ?? 9900);
let log = [];
let n = 0;

http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
    if (req.url === "/__log" && req.method === "GET") return send(200, log);
    if (req.url === "/__log" && req.method === "DELETE") { log = []; return send(200, { ok: true }); }
    if (req.method !== "POST" || req.url !== "/emails") return send(404, { message: "no" });
    if (!(req.headers.authorization ?? "").startsWith("Bearer ")) return send(401, { message: "sin clave" });
    let email;
    try { email = JSON.parse(body); } catch { return send(422, { message: "JSON no válido" }); }
    if (!email.from || !email.to || !email.subject || !email.html) return send(422, { message: "faltan campos" });
    const id = `em_${++n}`;
    log.push({ id, idempotencyKey: req.headers["idempotency-key"] ?? null, ...email });
    return send(200, { id });
  });
}).listen(PORT, () => console.log(`Correo falso en :${PORT}`));
