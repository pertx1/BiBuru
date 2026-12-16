import "server-only";
import { z } from "zod";
import { resolveBusiness } from "@/lib/ai/actors";
import { ORDER_STATUS_LABEL } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { formatDecimal, formatEUR } from "@/lib/money";
import { customerKey } from "@/lib/orders/payments";
import { reminderMessage, waPhone, whatsappUrl, instagramUrl, contactOf } from "@/lib/orders/reminder";
import { garmentLabel } from "@/lib/production/stock";
import { normalizeText } from "@/lib/production/text";
import { orderSchema } from "@/lib/schemas";
import { resolveLineStock } from "@/lib/stock/link";
import { loadStockLinkContext } from "@/lib/stock/service";
import { amountToCents } from "./expense-tools";
import { tool, ToolError, type McpTool } from "./protocol";
import { matchArticle, parseOrderStatus, type Article } from "./rules";
import { actor, businessArg, dayArg, link, today, type McpCtx } from "./tools";

/**
 * Ventas desde la IA: crear pedidos (SOLO tras confirmar con la persona), cobrar, cambiar estado, recordar pago y ajustar
 * stock. Clave de servicio: TODA consulta filtra por el espacio de la clave. Nada se borra.
 */
const s = (max: number) => z.string().trim().max(max);
const money = z.union([z.number().min(0).max(1_000_000), s(20)]);

async function orderOf(c: McpCtx, id: string) {
  const { data } = await c.db.from("orders").select("id, business_id, customer, status, total_cents, paid_cents, due_cents, order_date, order_number").eq("id", id).eq("workspace_id", c.workspaceId).maybeSingle();
  if (!data) throw new ToolError("No existe ese pedido en BiBuru (mira el id con listar_pedidos).");
  return data;
}

/** Artículos del stock de un negocio con su etiqueta legible (la misma que enseña ver_stock). */
async function articles(c: McpCtx, biz: string): Promise<Article[]> {
  const [t, d, it] = await Promise.all([
    c.db.from("tshirt_stocks").select("model, size, quantity").eq("workspace_id", c.workspaceId).eq("business_id", biz),
    c.db.from("dtf_stocks").select("name, variant, quantity").eq("workspace_id", c.workspaceId).eq("business_id", biz),
    c.db.from("stock_items").select("id, name, variant, quantity").eq("workspace_id", c.workspaceId).eq("business_id", biz),
  ]);
  return [
    ...(t.data ?? []).map((r) => ({ key: `tshirt|${r.model}|${r.size}`, label: `${garmentLabel(r.model)} ${r.size}`, quantity: r.quantity })),
    ...(d.data ?? []).map((r) => ({ key: `dtf|${r.name}|${r.variant}`, label: `DTF ${r.name}${r.variant === "UNICO" ? "" : ` ${r.variant.toLowerCase()}`}`, quantity: r.quantity })),
    ...(it.data ?? []).map((r) => ({ key: `item|${r.id}`, label: `${r.name}${r.variant ? ` ${r.variant}` : ""}`, quantity: r.quantity })),
  ];
}

export const MCP_SALES_TOOLS: McpTool<McpCtx>[] = [
  tool({
    name: "crear_pedido", title: "Crear pedido",
    description: "Crea un pedido en un negocio. OBLIGATORIO: antes de llamarla, enseña a la persona el resumen (cliente, productos con talla y cantidad, precios, total, canal, fecha y si ya está pagado) y espera a que confirme. " +
      "Sin precio, se usa el del catálogo del negocio. ya_pagado = registra el cobro por el total. Devuelve el enlace para revisarlo en la app.",
    input: z.object({
      negocio: s(120).min(1), cliente: s(120).optional(), canal: s(60).optional().describe("Instagram, WhatsApp, web, Vinted…"),
      fecha: s(40).optional().describe("hoy (por defecto), ayer, 2026-12-01…"), estado: s(30).optional().describe("sin hacer (por defecto), en casa, en paquete, enviado…"),
      lineas: z.array(z.object({
        producto: s(80).min(1), color: s(40).optional(), talla: s(20).optional(), prenda: z.enum(["camiseta", "sudadera", "otro"]).optional(),
        cantidad: z.number().int().min(1).max(10_000).default(1), precio: money.optional().describe("Precio por unidad en euros"),
      })).min(1).max(50),
      telefono: s(20).optional(), instagram: s(31).optional(), email: s(254).optional(), notas: s(2000).optional().describe("Dirección de envío y otros datos"),
      ya_pagado: z.boolean().optional(), metodo_pago: z.enum(["bizum", "efectivo", "transferencia", "tarjeta", "otro"]).optional(),
    }),
    async run(c, a) {
      const biz = await resolveBusiness(actor(c), a.negocio);
      if (!biz) { await businessArg(c, a.negocio); throw new ToolError("Di de qué negocio es el pedido."); }
      const status = a.estado ? parseOrderStatus(a.estado) : "sin_hacer";
      if (!status) throw new ToolError(`No entiendo el estado «${a.estado}». Usa: ${Object.values(ORDER_STATUS_LABEL).join(", ")}.`);
      const date = (a.fecha ? dayArg(c, a.fecha) : null) ?? today(c);
      const prices: (number | null)[] = a.lineas.map((l) => (l.precio === undefined ? null : typeof l.precio === "number" && l.precio === 0 ? 0 : amountToCents(l.precio)));
      if (a.lineas.some((l, i) => l.precio !== undefined && prices[i] === null)) throw new ToolError("Algún precio no es válido: pon por ejemplo 19,90.");
      const { data: products } = await c.db.from("products").select("id, name, price_cents, cost_cents").eq("workspace_id", c.workspaceId).eq("business_id", biz.id);
      const lines = a.lineas.map((l, i) => {
        const cat = products?.find((p) => normalizeText(p.name) === normalizeText(l.producto));
        const price = prices[i] ?? cat?.price_cents ?? 0;
        return { product_id: cat?.id ?? null, product_name: cat?.name ?? l.producto, color: l.color ?? "", size: l.talla ?? "", garment: l.prenda ?? null, quantity: l.cantidad, unit_price: formatDecimal(price), unit_cost: formatDecimal(cat?.cost_cents ?? 0) };
      });
      const p = orderSchema.safeParse({
        business_id: biz.id, order_date: date, customer: a.cliente ?? "", channel: a.canal ?? "", status, notes: a.notas ?? "",
        customer_phone: a.telefono ?? "", customer_instagram: a.instagram ?? "", customer_email: a.email ?? "", items: lines,
      });
      if (!p.success) throw new ToolError(p.error.issues[0]?.message ?? "Revisa los datos del pedido.");
      const d = p.data;
      const { data: order, error } = await c.db.from("orders").insert({
        workspace_id: c.workspaceId, user_id: c.userId, business_id: biz.id, order_date: d.order_date, customer: d.customer ?? null, channel: d.channel ?? null, status: d.status, notes: d.notes ?? null,
        customer_phone: d.customer_phone ?? null, customer_instagram: d.customer_instagram?.replace(/^@/, "") ?? null, customer_email: d.customer_email ?? null,
      }).select("id").single();
      if (error) throw new Error(error.message);
      // Como en la app: cada línea que encaje con un artículo del inventario descuenta del stock.
      const linkCtx = await loadStockLinkContext(biz.id, { supabase: c.db, workspaceId: c.workspaceId }).catch(() => null);
      const rows = d.items.map((it) => {
        const row = { product_id: it.product_id ?? null, product_name: it.product_name, color: it.color ?? null, size: it.size ?? null, garment: it.garment ?? null, quantity: it.quantity, unit_price_cents: it.unit_price, unit_cost_cents: it.unit_cost };
        const eff = linkCtx ? resolveLineStock(row, linkCtx) : [];
        return { workspace_id: c.workspaceId, user_id: c.userId, order_id: order.id, ...row, stock_effects: eff.length ? eff : null };
      });
      const { error: e2 } = await c.db.from("order_items").insert(rows);
      if (e2) { await c.db.from("orders").delete().eq("id", order.id).eq("workspace_id", c.workspaceId); throw new Error(e2.message); }
      if (linkCtx) await c.db.rpc("apply_order_stock", { p_order: order.id });
      const total = rows.reduce((t, r) => t + r.quantity * r.unit_price_cents, 0);
      let paidError = false;
      if (a.ya_pagado && total > 0) {
        const { error: e3 } = await c.db.from("order_payments").insert({ workspace_id: c.workspaceId, user_id: c.userId, order_id: order.id, paid_on: date, amount_cents: total, method: a.metodo_pago ?? "otro", note: "Pagado (apuntado desde la IA)" });
        if (e3) paidError = true;
      }
      const noPrice = rows.filter((r) => r.unit_price_cents === 0).map((r) => r.product_name);
      return [
        `Pedido creado en ${biz.name}: ${d.customer ?? "sin cliente"} · ${rows.map((r) => `${r.quantity}× ${r.product_name}${r.color ? ` ${r.color}` : ""}${r.size ? ` ${r.size}` : ""}`).join(", ")} · ${formatEUR(total)} · ${formatDate(date)} · ${ORDER_STATUS_LABEL[d.status]}${a.ya_pagado && !paidError ? " · pagado" : ""}.`,
        paidError ? "Ojo: el pedido se creó pero NO se pudo apuntar el cobro. Usa marcar_cobrado." : "",
        noPrice.length ? `Ojo: sin precio (0 €): ${noPrice.join(", ")}. Dile a la persona que lo revise.` : "",
        `id: ${order.id}`, `Revisarlo o cambiarlo: ${link(c, `/negocios/${biz.id}/pedidos?abrir=${order.id}`)}`,
      ].filter(Boolean).join("\n");
    },
  }),

  tool({
    name: "marcar_cobrado", title: "Marcar pedido como cobrado",
    description: "Registra el cobro de lo que falte de un pedido (por defecto hoy). Necesita el id del pedido (listar_pedidos o quien_me_debe). Confirma antes con la persona.",
    input: z.object({ id: z.uuid(), metodo: z.enum(["bizum", "efectivo", "transferencia", "tarjeta", "otro"]).optional(), fecha: s(40).optional() }),
    async run(c, a) {
      const o = await orderOf(c, a.id);
      if (o.status === "cancelado") throw new ToolError("Ese pedido está cancelado.");
      const left = o.total_cents - o.paid_cents;
      if (left <= 0) {
        await c.db.from("orders").update({ payment_reviewed: true }).eq("id", o.id).eq("workspace_id", c.workspaceId);
        return "Ese pedido ya estaba cobrado entero.";
      }
      const paidOn = (a.fecha ? dayArg(c, a.fecha) : null) ?? today(c);
      const { error } = await c.db.from("order_payments").insert({ workspace_id: c.workspaceId, user_id: c.userId, order_id: o.id, paid_on: paidOn, amount_cents: left, method: a.metodo ?? "otro", note: "Marcado como pagado (IA)" });
      if (error) throw new Error(error.message);
      return `Cobrado: ${formatEUR(left)} de ${o.customer ?? "sin cliente"} (${formatDate(paidOn)}).\n${link(c, `/negocios/${o.business_id}/pedidos?abrir=${o.id}`)}`;
    },
  }),

  tool({
    name: "cambiar_estado_pedido", title: "Cambiar estado de un pedido",
    description: "Cambia el estado de un pedido: sin hacer, en casa, en paquete, enviado, sin llegar o cancelado (el stock se ajusta solo). Necesita el id.",
    input: z.object({ id: z.uuid(), estado: s(30).min(1) }),
    async run(c, a) {
      const status = parseOrderStatus(a.estado);
      if (!status) throw new ToolError(`No entiendo el estado «${a.estado}». Usa: ${Object.values(ORDER_STATUS_LABEL).join(", ")}.`);
      const o = await orderOf(c, a.id);
      if (o.status === status) return `Ya estaba como «${ORDER_STATUS_LABEL[status]}».`;
      const { error } = await c.db.from("orders").update({ status }).eq("id", o.id).eq("workspace_id", c.workspaceId);
      if (error) throw new Error(error.message);
      return `Pedido de ${o.customer ?? "sin cliente"}: ${ORDER_STATUS_LABEL[o.status as keyof typeof ORDER_STATUS_LABEL] ?? o.status} → ${ORDER_STATUS_LABEL[status]}.\n${link(c, `/negocios/${o.business_id}/pedidos?abrir=${o.id}`)}`;
    },
  }),

  tool({
    name: "recordar_pago", title: "Recordar un pago",
    description: "Prepara el mensaje para recordar a un cliente lo que debe (todos sus pedidos pendientes del negocio) y devuelve el enlace de WhatsApp con el texto listo. La persona lo envía; no se manda nada solo. Pasa el id de un pedido o el cliente y el negocio.",
    input: z.object({ id: z.uuid().optional().describe("Id de un pedido del cliente"), cliente: s(120).optional(), negocio: s(120).optional() }),
    async run(c, a) {
      let biz: string, customer: string | null;
      if (a.id) { const o = await orderOf(c, a.id); biz = o.business_id; customer = o.customer; }
      else {
        if (!a.cliente) throw new ToolError("Dime el id de un pedido o el nombre del cliente.");
        const b = await businessArg(c, a.negocio);
        if (!b) throw new ToolError("Dime también de qué negocio.");
        biz = b; customer = a.cliente;
      }
      const key = customerKey(customer);
      if (!key) throw new ToolError("Ese pedido no tiene cliente: no sé a quién escribir.");
      const [{ data: rows }, { data: b }] = await Promise.all([
        c.db.from("orders").select("id, customer, order_number, order_date, due_cents, customer_phone, customer_instagram, customer_email, last_reminder_at").eq("workspace_id", c.workspaceId).eq("business_id", biz).ilike("customer", `%${key.split(" ")[0].replace(/[\\%_]/g, "_")}%`).order("order_date", { ascending: false }).limit(300),
        c.db.from("businesses").select("name, payment_note").eq("id", biz).eq("workspace_id", c.workspaceId).maybeSingle(),
      ]);
      const mine = (rows ?? []).filter((o) => customerKey(o.customer) === key).map((o) => ({ ...o, due_cents: Number(o.due_cents ?? 0) }));
      const due = mine.filter((o) => o.due_cents > 0);
      if (!due.length) return `${customer} no debe nada en ${b?.name ?? "este negocio"}.`;
      const text = reminderMessage({ customer, businessName: b?.name, paymentNote: b?.payment_note, orders: due });
      const contact = contactOf(mine);
      await c.db.from("orders").update({ last_reminder_at: new Date().toISOString() }).eq("workspace_id", c.workspaceId).in("id", due.map((o) => o.id));
      return [
        `Mensaje para ${customer} (debe ${formatEUR(due.reduce((t, o) => t + o.due_cents, 0))}):`, "", text, "",
        `WhatsApp: ${whatsappUrl(contact.phone, text)}${waPhone(contact.phone) ? "" : " (no hay teléfono guardado: elige el chat al abrirlo)"}`,
        contact.instagram ? `Instagram (copia el texto): ${instagramUrl(contact.instagram)}` : null,
        "Apuntado como «recordado hoy» en sus pedidos.",
      ].filter((x) => x !== null).join("\n");
    },
  }),

  tool({
    name: "ajustar_stock", title: "Ajustar stock",
    description: "Suma, resta o fija la cantidad de un artículo del stock de un negocio («camiseta negra M», «DTF Luna», «bolsas»). Usa cambio (+5 / −2) o poner_en (cantidad final). Queda apuntado en el historial.",
    input: z.object({
      negocio: s(120).min(1), articulo: s(120).min(1),
      cambio: z.number().int().min(-100_000).max(100_000).optional(), poner_en: z.number().int().min(0).max(1_000_000).optional(),
      motivo: s(200).optional(),
    }),
    async run(c, a) {
      if ((a.cambio === undefined) === (a.poner_en === undefined)) throw new ToolError("Pasa «cambio» (+5, −2) o «poner_en» (cantidad final), uno de los dos.");
      const biz = await businessArg(c, a.negocio);
      if (!biz) throw new ToolError("Di de qué negocio.");
      const list = await articles(c, biz);
      const m = matchArticle(a.articulo, list);
      if ("none" in m) throw new ToolError(`No encuentro «${a.articulo}» en el stock. ${list.length ? `Hay: ${list.slice(0, 15).map((x) => x.label).join(", ")}${list.length > 15 ? "…" : ""}.` : "Este negocio no tiene stock."}`);
      if ("many" in m) throw new ToolError(`¿Cuál de estos? ${m.many.slice(0, 10).map((x) => x.label).join(" · ")}`);
      const art = m.hit;
      const delta = a.cambio ?? a.poner_en! - art.quantity;
      if (delta === 0) return `${art.label} ya tenía ${art.quantity}.`;
      const [type, x, y] = art.key.split("|");
      // Compare-and-set sobre la cantidad leída: si otro cambio entra a la vez, no se pisa.
      const filter: Record<string, string> = type === "tshirt" ? { model: x, size: y } : type === "dtf" ? { name: x, variant: y } : { id: x };
      const table = type === "tshirt" ? "tshirt_stocks" : type === "dtf" ? "dtf_stocks" : "stock_items";
      let q = c.db.from(table as "stock_items").update({ quantity: art.quantity + delta }).eq("workspace_id", c.workspaceId).eq("business_id", biz).eq("quantity", art.quantity);
      for (const [k, v] of Object.entries(filter)) q = q.eq(k as "id", v);
      const { data: done, error } = await q.select("id");
      if (error) throw new Error(error.message);
      if (!done?.length) throw new ToolError("El stock acaba de cambiar; vuelve a intentarlo.");
      await c.db.from("stock_movements").insert({
        workspace_id: c.workspaceId, user_id: c.userId, business_id: biz, item_key: art.key, label: art.label.slice(0, 200),
        kind: a.poner_en !== undefined ? "ajuste" : delta > 0 ? "entrada" : "salida", delta, reason: a.motivo ?? "Desde la IA", moved_on: today(c),
      });
      return `${art.label}: ${art.quantity} → ${art.quantity + delta}.\n${link(c, `/negocios/${biz}/stock`)}`;
    },
  }),
];
