import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isOwnerEmail } from "@/lib/owner";

/** ¿La sesión actual es del dueño? (servidor; una vez por petición). */
export const isOwner = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return isOwnerEmail(data.user?.email);
});
