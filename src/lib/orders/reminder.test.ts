import { describe, expect, it } from "vitest";
import { contactOf, firstName, igUser, instagramUrl, lastReminder, mailtoUrl, reminderMessage, reminderSubject, remindedLabel, waPhone, whatsappUrl } from "./reminder";

const nb = " "; // Intl pone un espacio duro antes del €

describe("mensaje", () => {
  it("un pedido: nombre, importe con miles, nº y fecha, y cómo pagar si lo hay", () => {
    const m = reminderMessage({
      customer: "Ana López", businessName: "Akerra", paymentNote: "Bizum al 600 111 222",
      orders: [{ order_number: "123", order_date: "2026-12-03", due_cents: 123450 }],
    });
    expect(m).toBe(
      `¡Hola, Ana! Te escribo de Akerra. Me queda pendiente el pago del pedido nº 123 (03/12/2026): 1.234,50${nb}€.\n` +
      "Cuando puedas, ¿me lo haces? Puedes pagarme así: Bizum al 600 111 222\n¡Muchas gracias!",
    );
  });
  it("sin datos de pago no se inventan; sin cliente saluda sin nombre", () => {
    const m = reminderMessage({ customer: null, orders: [{ order_number: null, order_date: "2026-12-01", due_cents: 500 }] });
    expect(m).toContain("¡Hola! Me queda pendiente el pago del pedido del 01/12/2026: 5,00");
    expect(m).not.toMatch(/Bizum|IBAN|pagarme así/);
  });
  it("varios pedidos: suma y los nombra (más de 3, resumido)", () => {
    const two = reminderMessage({ customer: "Jon", orders: [
      { order_number: "2", order_date: "2026-12-05", due_cents: 1000 }, { order_number: null, order_date: "2026-12-01", due_cents: 250 },
    ] });
    expect(two).toContain("de los pedidos del 01/12/2026 y nº 2 (05/12/2026): 12,50");
    const many = reminderMessage({ customer: "Jon", orders: [1, 2, 3, 4].map((d) => ({ order_number: null, order_date: `2026-11-0${d}`, due_cents: 100 })) });
    expect(many).toContain("el pago de 4 pedidos (el primero del 01/11/2026): 4,00");
  });
  it("asunto", () => {
    expect(reminderSubject({ businessName: "Akerra", orders: [{ order_number: "7", order_date: "2026-12-01", due_cents: 1 }] })).toBe("Pago pendiente · Akerra · pedido nº 7");
    expect(reminderSubject({ orders: [] })).toBe("Pago pendiente");
  });
  it("nombre de pila", () => {
    expect(firstName("  María  José Pérez")).toBe("María");
    expect(firstName("Sin cliente")).toBeNull();
  });
});

describe("enlaces", () => {
  it("WhatsApp con teléfono (móvil español sin prefijo → 34) o para elegir contacto", () => {
    expect(waPhone("600 111 222")).toBe("34600111222");
    expect(waPhone("+34 600-111-222")).toBe("34600111222");
    expect(waPhone("0033 6 12 34 56 78")).toBe("33612345678");
    expect(waPhone("123")).toBeNull();
    expect(whatsappUrl("600111222", "Hola & adiós")).toBe("https://wa.me/34600111222?text=Hola%20%26%20adi%C3%B3s");
    expect(whatsappUrl(null, "Hola")).toBe("https://wa.me/?text=Hola");
  });
  it("Instagram: chat del usuario o la bandeja", () => {
    expect(igUser("@ana.lopez_")).toBe("ana.lopez_");
    expect(igUser("https://www.instagram.com/ana.lopez/?hl=es")).toBe("ana.lopez");
    expect(igUser("ana lopez")).toBeNull();
    expect(instagramUrl("@ana")).toBe("https://ig.me/m/ana");
    expect(instagramUrl("")).toBe("https://www.instagram.com/direct/inbox/");
  });
  it("correo con asunto y cuerpo; sin correo válido, sin destinatario", () => {
    expect(mailtoUrl("ana@x.com", "Pago pendiente", "Hola\nAna")).toBe("mailto:ana@x.com?subject=Pago%20pendiente&body=Hola%0AAna");
    expect(mailtoUrl("no es correo", "A", "B")).toBe("mailto:?subject=A&body=B");
  });
});

describe("contacto y último recordatorio", () => {
  const orders = [
    { order_number: null, order_date: "2026-12-01", due_cents: 1, customer_phone: "611", customer_email: "viejo@x.com", last_reminder_at: "2026-12-10T10:00:00Z" },
    { order_number: null, order_date: "2026-12-05", due_cents: 1, customer_phone: " ", customer_instagram: "@ana", last_reminder_at: null },
  ];
  it("lo más reciente que haya en los pedidos", () => {
    expect(contactOf(orders)).toEqual({ phone: "611", instagram: "@ana", email: "viejo@x.com" });
    expect(lastReminder(orders)).toBe("2026-12-10T10:00:00Z");
    expect(lastReminder([])).toBeNull();
  });
  it("«Recordado hace 3 días» por días naturales en Madrid", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    expect(remindedLabel("2026-12-10T23:30:00Z", now)).toBe("Recordado hace 2 días"); // 00:30 del 11 en Madrid
    expect(remindedLabel("2026-12-10T10:00:00Z", now)).toBe("Recordado hace 3 días");
    expect(remindedLabel("2026-12-13T08:00:00Z", now)).toBe("Recordado hoy");
    expect(remindedLabel("2026-12-12T08:00:00Z", now)).toBe("Recordado ayer");
    expect(remindedLabel(null, now)).toBeNull();
  });
});
