/**
 * Tope del proveedor de correo y reparto por tandas. Puro (con tests).
 * Resend gratis: 100 correos al día y 3.000 al mes (y 2 peticiones por segundo). Se puede cambiar con `EMAIL_DAILY_LIMIT`,
 * `EMAIL_MONTHLY_LIMIT` y `EMAIL_TRANSACTIONAL_RESERVE` (lo que se guarda cada día para los transaccionales: fin de prueba,
 * cobro fallido, afiliados). Lo que no cabe se queda en cola y sale al día siguiente.
 */
export type EmailLimits = { daily: number; monthly: number; reserve: number };

const int = (v: string | undefined, def: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v?.trim() ? Math.min(max, Math.max(min, Math.trunc(n))) : def;
};

export function emailLimits(env: Record<string, string | undefined>): EmailLimits {
  const daily = int(env.EMAIL_DAILY_LIMIT, 100, 1, 100_000);
  return {
    daily,
    monthly: int(env.EMAIL_MONTHLY_LIMIT, 3000, 1, 10_000_000),
    reserve: Math.min(int(env.EMAIL_TRANSACTIONAL_RESERVE, 10, 0, 100_000), daily),
  };
}

/**
 * Cuántos se pueden enviar ahora: `total` (cualquier correo) y `marketing` (sin tocar la reserva de transaccionales).
 * `batch` = máximo por pasada del cron (cabe en el tiempo de la función y en el límite de peticiones por segundo).
 */
export function emailAllowance(l: EmailLimits, sent: { today: number; month: number }, batch: number): { total: number; marketing: number } {
  const left = Math.max(0, Math.min(l.daily - sent.today, l.monthly - sent.month));
  const total = Math.max(0, Math.min(batch, left));
  const marketing = Math.max(0, Math.min(total, l.daily - l.reserve - sent.today, l.monthly - l.reserve - sent.month));
  return { total, marketing };
}

/** Correos de marketing que caben al día (para planificar campañas). */
export const marketingPerDay = (l: EmailLimits) => Math.max(1, l.daily - l.reserve);

/** Días que tarda en salir una campaña para `recipients` personas. */
export function campaignDays(recipients: number, l: EmailLimits): number {
  return Math.max(1, Math.ceil(Math.max(0, recipients) / marketingPerDay(l)));
}

/** Reintentos de un fallo temporal: 5, 15, 45, 135 min… (como mucho 6 h). Tras `MAX_EMAIL_ATTEMPTS` se da por fallido. */
export const MAX_EMAIL_ATTEMPTS = 6;
export function retryDelayMinutes(attempts: number): number {
  return Math.min(360, 5 * 3 ** Math.max(0, attempts - 1));
}
