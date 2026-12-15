import "server-only";
import { getContext } from "@/lib/context";
import { addDays, nowLocal } from "@/lib/dates";
import { bufferText, clampTarget, contentBuffer, toItems, type Buffer, type RestPeriod } from "./buffer";
import { loadRests, postsBetween } from "./rest";

export type BufferView = { buffer: Buffer; text: string; rests: RestPeriod[]; today: string };

/** Colchón de quien mira (objetivo y descansos suyos), de un negocio o de todos. */
export async function loadBuffer(businessId: string | null): Promise<BufferView> {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const today = nowLocal(new Date(), timezone).date;
  const [{ data: prefs }, rests] = await Promise.all([
    supabase.from("user_ui_prefs").select("content_buffer_days").eq("user_id", userId).eq("workspace_id", workspaceId).maybeSingle(),
    loadRests(supabase, userId, workspaceId, today),
  ]);
  const target = clampTarget(prefs?.content_buffer_days);
  const posts = await postsBetween(supabase, workspaceId, today, addDays(today, target - 1));
  const buffer = contentBuffer({ today, target, items: toItems(posts, timezone, businessId), rests });
  return { buffer, text: bufferText(buffer), rests, today };
}

