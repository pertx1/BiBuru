import { describe, expect, it } from "vitest";
import { amountToCents } from "./expense-tools";

describe("importe dicho por Claude", () => {
  it("números y textos en formato español", () => {
    expect(amountToCents(12.5)).toBe(1250);
    expect(amountToCents("12,50")).toBe(1250);
    expect(amountToCents("12.50 €")).toBe(1250);
    expect(amountToCents("1.234,56")).toBe(123456);
    expect(amountToCents("80")).toBe(8000);
    expect(amountToCents("0")).toBeNull();
    expect(amountToCents("doce")).toBeNull();
    expect(amountToCents(-3)).toBeNull();
  });
});
