import { describe, expect, it } from "vitest";
import { validateField, validateLookup } from "./validation";

describe("validateLookup", () => {
  it("builds a request and tidies whitespace without rewriting the batch", () => {
    const out = validateLookup({ productName: "  Example  Tablet 500 ", batch: " SYN/24A 001 ", manufacturer: "" });
    expect(out).toEqual({
      ok: true,
      request: {
        product_name: "Example Tablet 500",
        batch: "SYN/24A 001",
        manufacturer: null,
        expiry: null,
        input_source: "manual",
      },
    });
  });

  it("requires product and batch, not manufacturer", () => {
    const out = validateLookup({ productName: "", batch: "", manufacturer: "" });
    expect(out.ok).toBe(false);
    if (!out.ok) {
      expect(Object.keys(out.errors).sort()).toEqual(["batch", "productName"]);
    }
  });

  it.each(["SYN-24A-001", "BE32456", "SCF/24/0049", "0081", "OTC-382A", "AB 12.3"])("accepts batch %s", (b) => {
    expect(validateField("batch", b)).toBeUndefined();
  });

  it.each(["-ABC", "AB#12", "<script>", "A", "x".repeat(41)])("rejects batch %s", (b) => {
    expect(validateField("batch", b)).toBeDefined();
  });

  it("rejects control characters", () => {
    expect(validateField("productName", "Tab\u0000let")).toBeDefined();
  });

  it("limits manufacturer length", () => {
    expect(validateField("manufacturer", "m".repeat(121))).toBeDefined();
  });
});
