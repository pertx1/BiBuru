"use client";

import { Check, Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { checkMcpConnection, createMcpToken, revokeMcpToken } from "@/app/(app)/ajustes/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Ajustes › «Conectar tu IA» (cuentas que no son del dueño; plan Max): una dirección con clave personal que sirve para
 * Claude, ChatGPT (modo desarrollador) y cualquier cliente MCP por URL. Pestañas con los pasos de cada una, copiar,
 * regenerar, probar y desconectar. El dueño sigue viendo «Conectar Claude» (`claude-connector.tsx`).
 */
type Status = { createdAt: string; lastUsedAt: string | null; lastClient: string | null } | null;
type Tab = "claude" | "chatgpt" | "otras";
const TABS: { id: Tab; label: string }[] = [{ id: "claude", label: "Claude" }, { id: "chatgpt", label: "ChatGPT" }, { id: "otras", label: "Otras" }];

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); }}>
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{done ? "Copiado" : label}
    </Button>
  );
}

const Code = ({ children }: { children: React.ReactNode }) => <code className="block whitespace-pre-wrap break-all rounded-xl bg-fill p-3 text-xs">{children}</code>;

export function AiConnector({ status }: { status: Status }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [url, setUrl] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("claude");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fmt = (iso: string) => new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const shown = url ?? "https://…/api/mcp/<tu clave>";

  const create = () => start(async () => {
    if (status && !confirm("Se creará una dirección nueva y la que tengas puesta en tu IA dejará de funcionar hasta que pongas la nueva. ¿Seguir?")) return;
    const r = await createMcpToken(window.location.origin);
    if (r.ok) { setUrl(r.url); setMsg(null); } else setMsg({ ok: false, text: r.error });
    router.refresh();
  });

  /** Con la dirección a mano, prueba de verdad (lo mismo que hace la IA al conectarse); sin ella, la comprobación del servidor. */
  const test = () => start(async () => {
    if (!url) { const r = await checkMcpConnection(); setMsg({ ok: r.ok, text: r.message }); return; }
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
      const body = (await res.json()) as { result?: { tools?: unknown[] }; error?: { message: string } };
      const n = body.result?.tools?.length ?? 0;
      setMsg(res.ok && n ? { ok: true, text: `Funciona: tu IA verá ${n} herramientas de BiBuru.` } : { ok: false, text: body.error?.message ?? "No responde como debería. Genera la dirección otra vez." });
    } catch { setMsg({ ok: false, text: "No se ha podido conectar. Revisa tu conexión y prueba otra vez." }); }
  });

  return (
    <div className="flex flex-col gap-4 text-sm">
      <p className="text-muted">Tu IA podrá <strong className="text-foreground">ver y apuntar</strong> en BiBuru: «apunta el pedido de Marta», «¿quién me debe?», «programa el reel del viernes a las 18:00», «súmale 10 camisetas negras M al stock». Antes de crear pedidos, gastos o publicaciones te pedirá que lo confirmes.</p>

      <div className="flex flex-col gap-2 rounded-2xl border border-border p-3">
        <p className={cn("font-medium", status ? "text-foreground" : "text-muted")}>
          {status ? <>Conectado desde el {fmt(status.createdAt)}{status.lastUsedAt ? ` · último uso: ${fmt(status.lastUsedAt)}` : " · aún no se ha usado"}</> : "Aún no hay dirección."}
        </p>
        {url && (
          <>
            <Code>{url}</Code>
            <p className="text-xs text-muted">Lleva tu clave personal: no la compartas. Cópiala ahora; no se vuelve a mostrar.</p>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending} onClick={create}>{status ? "Generar dirección nueva" : "Generar mi dirección"}</Button>
          {url && <CopyButton text={url} label="Copiar dirección" />}
          {status && <Button type="button" variant="secondary" disabled={pending} onClick={test}>Probar</Button>}
          {status && <Button type="button" variant="secondary" disabled={pending} onClick={() => { if (confirm("¿Desconectar tu IA? Dejará de poder ver y apuntar en BiBuru.")) start(async () => { const r = await revokeMcpToken(); setUrl(null); setMsg({ ok: r.ok, text: r.ok ? "Desconectado." : (r.error ?? "No se pudo") }); router.refresh(); }); }}>Desconectar</Button>}
        </div>
        {msg && <p role="status" className={cn("text-sm", msg.ok ? "text-[var(--good)]" : "text-danger")}>{msg.text}</p>}
      </div>

      <div role="tablist" aria-label="Elige tu IA" className="grid grid-cols-3 gap-1 rounded-full bg-fill p-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" id={`ia-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`ia-panel-${t.id}`} onClick={() => setTab(t.id)}
            className={cn("min-h-11 rounded-full px-2 font-medium md:min-h-9", tab === t.id ? "key-primary" : "text-muted")}>{t.label}</button>
        ))}
      </div>

      <div role="tabpanel" id={`ia-panel-${tab}`} aria-labelledby={`ia-tab-${tab}`} className="flex flex-col gap-3">
        {tab === "claude" && (
          <>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>En el ordenador, abre <strong>claude.ai</strong> → <strong>Ajustes</strong> → <strong>Conectores</strong> → <strong>Añadir conector personalizado</strong>.</li>
              <li>Nombre: <strong>BiBuru</strong>. URL: pega tu dirección. Pulsa <strong>Añadir</strong>. Sirve también en la app del móvil.</li>
              <li>En un chat, en el botón de herramientas, deja <strong>BiBuru</strong> activado. La primera vez te pedirá permiso para cada herramienta.</li>
            </ol>
            <p className="text-muted">¿Usas Claude Code? En la terminal:</p>
            <Code>{`claude mcp add --transport http --scope user biburu ${shown}`}</Code>
            {url && <div><CopyButton text={`claude mcp add --transport http --scope user biburu ${url}`} label="Copiar comando" /></div>}
          </>
        )}
        {tab === "chatgpt" && (
          <>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>En <strong>chatgpt.com</strong> (en el ordenador), abre <strong>Ajustes</strong> → <strong>Aplicaciones y conectores</strong> → <strong>Configuración avanzada</strong> y activa el <strong>Modo desarrollador</strong>.</li>
              <li>Vuelve a <strong>Aplicaciones y conectores</strong> y pulsa <strong>Crear</strong>. Nombre: <strong>BiBuru</strong>. URL del servidor MCP: pega tu dirección. Autenticación: <strong>Sin autenticación</strong> (la clave ya va en la dirección).</li>
              <li>Marca que confías en la aplicación y pulsa <strong>Crear</strong>.</li>
              <li>En un chat, pulsa <strong>+</strong> → <strong>Más</strong> → <strong>Modo desarrollador</strong> y elige <strong>BiBuru</strong>. ChatGPT te pedirá confirmar antes de apuntar algo.</li>
            </ol>
            <p className="text-xs text-muted">El modo desarrollador depende de tu plan de ChatGPT y OpenAI puede cambiar los nombres de los menús. Sin él, BiBuru también funciona en las búsquedas de ChatGPT (solo lectura).</p>
          </>
        )}
        {tab === "otras" && (
          <>
            <p>Cualquier IA o programa que acepte un <strong>servidor MCP remoto por URL</strong> («Streamable HTTP») sirve: pega tu dirección como URL del servidor, sin autenticación.</p>
            <p className="text-muted">Si prefiere la clave en una cabecera, usa esta URL y la cabecera <code>Authorization: Bearer &lt;tu clave&gt;</code> (la clave es lo que va detrás de <code>/api/mcp/</code>):</p>
            <Code>{url ? url.replace(/\/api\/mcp\/.*/, "/api/mcp") : "https://…/api/mcp"}</Code>
            <p className="text-muted">En programas con archivo de configuración (Cursor, VS Code…):</p>
            <Code>{JSON.stringify({ mcpServers: { biburu: { url: shown } } }, null, 2)}</Code>
          </>
        )}
      </div>
    </div>
  );
}
