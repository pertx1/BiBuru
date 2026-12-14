import { describe, expect, it } from "vitest";
import { isOwnerEmail } from "./owner";

describe("isOwnerEmail", () => {
  it("sin listas, todos son dueños (nada cambia hasta configurarlo)", () => {
    expect(isOwnerEmail("a@x.com", {})).toBe(true);
  });
  it("usa OWNER_EMAILS si está puesta", () => {
    const env = { owners: "Yo@X.com", allowed: "otro@x.com" };
    expect(isOwnerEmail(" yo@x.com ", env)).toBe(true);
    expect(isOwnerEmail("otro@x.com", env)).toBe(false);
  });
  it("si no, usa ALLOWED_EMAILS", () => {
    expect(isOwnerEmail("a@x.com", { allowed: "a@x.com, b@x.com" })).toBe(true);
    expect(isOwnerEmail("c@x.com", { allowed: "a@x.com" })).toBe(false);
  });
  it("sin correo no es dueño si hay lista", () => {
    expect(isOwnerEmail(null, { owners: "a@x.com" })).toBe(false);
  });
});
