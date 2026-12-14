/**
 * Variables públicas: se incrustan en el cliente. Next.js solo sustituye
 * accesos literales `process.env.NEXT_PUBLIC_*`, por eso se leen una a una.
 * Sin Zod a propósito: lo importa el cliente de Supabase del navegador y Zod pesa ~380 KB.
 */
export function getPublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let okUrl = false;
  try { okUrl = !!url && /^https?:$/.test(new URL(url).protocol); } catch { /* no es una URL */ }
  if (!okUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL no es una URL válida");
  if (!key || key.length < 20) throw new Error("Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (mín. 20 caracteres)");
  return { NEXT_PUBLIC_SUPABASE_URL: url!, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key };
}
