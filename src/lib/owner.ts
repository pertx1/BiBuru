import { normalizeEmail, parseAllowedEmails } from "./allowed-emails";

/**
 * ¿Es esta cuenta la del dueño de la app? Lo propio de su negocio (asistente de configuración, importar de PROFITY,
 * módulo de producción) solo lo ven estas cuentas.
 * - `OWNER_EMAILS` si está puesta.
 * - Si no, `ALLOWED_EMAILS` (la lista de siempre).
 * - Si las dos están vacías, todos son dueños: así nada cambia hasta configurarlo y nadie se queda sin nada por error.
 */
type OwnerEnv = { owners?: string; allowed?: string };
const envNow = (): OwnerEnv => ({ owners: process.env.OWNER_EMAILS, allowed: process.env.ALLOWED_EMAILS });

/** Correos del dueño (normalizados), o `null` si no hay ninguna lista: entonces todos cuentan como dueño. */
export function ownerEmailList(env: OwnerEnv = envNow()): string[] | null {
  const owners = parseAllowedEmails(env.owners);
  const list = owners.length ? owners : parseAllowedEmails(env.allowed);
  return list.length ? list : null;
}

export function isOwnerEmail(email: string | null | undefined, env: OwnerEnv = envNow()): boolean {
  const list = ownerEmailList(env);
  if (!list) return true;
  return !!email && list.includes(normalizeEmail(email));
}
