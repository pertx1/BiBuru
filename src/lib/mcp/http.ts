import "server-only";
import { after, NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { handleRpc, lockTools } from "./protocol";
import { lockedMessage } from "./access-rules";
import { MCP_CHATGPT_TOOLS } from "./chatgpt-tools";
import { MCP_CONTENT_TOOLS } from "./content-tools";
import { MCP_SALES_TOOLS } from "./sales-tools";
import { MCP_MORE_TOOLS } from "./more-tools";
import { MCP_EXPENSE_TOOLS } from "./expense-tools";
import { MCP_READ_TOOLS } from "./read-tools";
import { MCP_SAVINGS_TOOLS } from "./savings-tools";
import { MCP_INSTRUCTIONS, MCP_TOOLS, mcpContext } from "./tools";

/** Todas las herramientas: las de lectura (verlo todo) y las que crean o cambian (tareas, notas, proyectos…). */
export const ALL_TOOLS = [...MCP_TOOLS, ...MCP_EXPENSE_TOOLS, ...MCP_READ_TOOLS, ...MCP_SAVINGS_TOOLS, ...MCP_SALES_TOOLS, ...MCP_CONTENT_TOOLS, ...MCP_MORE_TOOLS, ...MCP_CHATGPT_TOOLS];

/**
 * Punto de entrada HTTP del conector de IA (Claude, ChatGPT u otras; MCP, «Streamable HTTP» sin estado). Público para el proxy de
 * sesión, pero exige la clave personal: en la dirección (`/api/mcp/<clave>`, lo que pide claude.ai) o en
 * `Authorization: Bearer` (Claude Code con `--header`).
 */
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });

function origin(request: NextRequest): string {
  const h = request.headers;
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"}`;
}

export async function mcpPost(request: NextRequest, pathToken: string | null): Promise<NextResponse> {
  if (Number(request.headers.get("content-length") ?? 0) > 200_000) return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Petición demasiado grande" } }, 413);
  const token = pathToken ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  let body: unknown;
  try { body = await request.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON no válido" } }, 400); }
  try {
    const ctx = await mcpContext(createAdminClient(), token, origin(request), request.headers.get("user-agent"), (fn) => after(fn))
      .catch((e) => { console.error("[mcp] clave:", e instanceof Error ? e.message : e); return "unavailable" as const; });
    // Solo una clave que no existe da 401 (Claude lo toma como «hay que volver a conectar»).
    if (ctx === "invalid") return json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Clave de BiBuru no válida: crea otra en BiBuru → Ajustes → Conectar tu IA." } }, 401);
    // Clave que existe pero sin plan: la IA sigue viendo las herramientas y cada una explica que hace falta el plan.
    const tools = ctx !== "unavailable" && ctx.allowed === false ? lockTools(ALL_TOOLS, lockedMessage(origin(request))) : ALL_TOOLS;
    const out = await handleRpc(body, tools, ctx === "unavailable" ? null : ctx, MCP_INSTRUCTIONS, (e) => console.error("[mcp] herramienta:", e instanceof Error ? e.message : e));
    return out === null ? new NextResponse(null, { status: 202 }) : json(out);
  } catch (e) {
    // Nunca una página de error: siempre JSON-RPC, para que Claude no corte la conexión.
    console.error("[mcp]", e instanceof Error ? e.message : e);
    const id = body && typeof body === "object" && !Array.isArray(body) && "id" in body ? (body as { id: unknown }).id : null;
    return json({ jsonrpc: "2.0", id: typeof id === "string" || typeof id === "number" ? id : null, error: { code: -32603, message: "Error interno de BiBuru. Vuelve a intentarlo." } });
  }
}

/** Sin flujo SSE del servidor ni sesiones: GET/DELETE no se usan (lo indica la especificación con 405). */
export const mcpNotAllowed = () => new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
