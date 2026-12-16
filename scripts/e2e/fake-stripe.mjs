// Stripe falso para e2e (`STRIPE_API_TEST_BASE=http://localhost:9800`, ignorado en Vercel). Guarda cada llamada
// (GET /__log las devuelve ya decodificadas) y responde como la API: sesiones de Checkout, portal y «expire».
// Las URLs de pago apuntan a una página local («Stripe falso») para que el navegador no salga de la máquina.
import http from "node:http";

const PORT = Number(process.env.FAKE_STRIPE_PORT ?? 9800);
const log = [];
let n = 0;

http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const send = (code, obj, type = "application/json") => { res.writeHead(code, { "Content-Type": type }); res.end(type === "application/json" ? JSON.stringify(obj) : obj); };
    if (req.method === "GET" && req.url === "/__log") return send(200, log);
    if (req.method === "GET" && req.url.startsWith("/pay/")) return send(200, "<!doctype html><meta charset=utf-8><title>Stripe falso</title><h1>Stripe falso</h1>", "text/html");
    if (req.method !== "POST") return send(404, { error: { message: "no" } });
    const params = Object.fromEntries(new URLSearchParams(body));
    log.push({ path: req.url, params, auth: (req.headers.authorization ?? "").startsWith("Bearer sk_") });
    if (req.url === "/v1/checkout/sessions") {
      const id = `cs_test_${++n}`;
      return send(200, { id, object: "checkout.session", url: `http://localhost:${PORT}/pay/${id}` });
    }
    if (/^\/v1\/checkout\/sessions\/[^/]+\/expire$/.test(req.url)) return send(200, { object: "checkout.session", status: "expired" });
    if (req.url === "/v1/billing_portal/sessions") return send(200, { url: `http://localhost:${PORT}/pay/portal` });
    return send(404, { error: { message: `ruta desconocida ${req.url}` } });
  });
}).listen(PORT, () => console.log(`Stripe falso en :${PORT}`));
