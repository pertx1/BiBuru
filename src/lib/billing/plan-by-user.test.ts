import { afterEach, describe, expect, it, vi } from "vitest";
import type { AdminClient } from "@/lib/supabase/admin";
import { planForUserId } from "./plan-by-user";

/** Cliente de servicio falso: `subscriptions`, `billing_state` y la lista del dueño. */
function fakeDb(o: { subs?: object[]; state?: object | null; owners?: string[] }): AdminClient {
  const table = (rows: unknown) => ({
    select: () => ({ eq: () => Object.assign(Promise.resolve({ data: rows, error: null }), { maybeSingle: async () => ({ data: rows, error: null }) }) }),
  });
  return {
    rpc: async () => ({ data: o.owners ?? [], error: null }),
    from: (t: string) => (t === "subscriptions" ? table(o.subs ?? []) : table(o.state ?? null)),
  } as unknown as AdminClient;
}
const future = new Date(Date.now() + 10 * 86400_000).toISOString();

describe("plan por id (sin sesión)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("sin Stripe: sin límites (max) para todos", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(await planForUserId(fakeDb({}), "u1")).toBe("max");
  });
  it("con Stripe: suscripción viva, prueba guardada o gratis", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("OWNER_EMAILS", "dueno@example.com");
    expect(await planForUserId(fakeDb({ subs: [{ plan: "basico", status: "active", current_period_end: future }] }), "u1")).toBe("basico");
    expect(await planForUserId(fakeDb({ state: { trial_reason: "starter", trial_ends_at: future } }), "u1")).toBe("max");
    expect(await planForUserId(fakeDb({ subs: [{ plan: "pro", status: "canceled", current_period_end: future }] }), "u1")).toBe("free");
  });
});
