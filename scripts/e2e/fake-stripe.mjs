// Stripe falso para e2e (`STRIPE_API_TEST_BASE=http://localhost:9800`, ignorado en Vercel). Guarda cada llamada
// (GET /__log las devuelve ya decodificadas) y responde como la API: sesiones de Checkout, portal y «expire».
// Las URLs de pago apuntan a una página local («Stripe falso») para que el navegador no salga de la máquina.
// Afiliados: saldo a favor del cliente (balance_transactions), transferencias y cuentas Connect Express.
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
    const acct = req.method === "GET" && /^\/v1\/accounts\/([^/?]+)$/.exec(req.url);
    if (acct) { log.push({ path: req.url, method: "GET", params: {}, auth: (req.headers.authorization ?? "").startsWith("Bearer sk_") }); return send(200, { id: acct[1], object: "account", capabilities: { transfers: "active" } }); }
    if (req.method !== "POST") return send(404, { error: { message: "no" } });
    const params = Object.fromEntries(new URLSearchParams(body));
    log.push({ path: req.url, params, auth: (req.headers.authorization ?? "").startsWith("Bearer sk_") });
    if (req.url === "/v1/checkout/sessions") {
      const id = `cs_test_${++n}`;
      return send(200, { id, object: "checkout.session", url: `http://localhost:${PORT}/pay/${id}` });
    }
    if (/^\/v1\/checkout\/sessions\/[^/]+\/expire$/.test(req.url)) return send(200, { object: "checkout.session", status: "expired" });
    if (req.url === "/v1/billing_portal/sessions") return send(200, { url: `http://localhost:${PORT}/pay/portal` });
    const bal = /^\/v1\/customers\/([^/]+)\/balance_transactions$/.exec(req.url);
    if (bal) return send(200, { id: `cbtxn_${++n}`, object: "customer_balance_transaction", customer: bal[1], amount: Number(params.amount), currency: params.currency });
    if (req.url === "/v1/transfers") return send(200, { id: `tr_${++n}`, object: "transfer", amount: Number(params.amount), destination: params.destination });
    if (req.url === "/v1/accounts") return send(200, { id: `acct_${++n}`, object: "account", capabilities: { transfers: "inactive" } });
    if (req.url === "/v1/account_links") return send(200, { object: "account_link", url: `http://localhost:${PORT}/pay/connect` });
    return send(404, { error: { message: `ruta desconocida ${req.url}` } });
  });
}).listen(PORT, () => console.log(`Stripe falso en :${PORT}`));
