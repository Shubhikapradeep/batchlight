import type { VerifyRequest } from "./api/types";

export interface LookupInput {
  productName: string;
  batch: string;
  manufacturer: string;
}

export type LookupField = keyof LookupInput;
export type FieldErrors = Partial<Record<LookupField, string>>;

export const LIMITS = {
  productName: { min: 2, max: 120 },
  batch: { min: 2, max: 40 },
  manufacturer: { max: 120 },
} as const;

// Letters, digits, spaces and the separators packs print: / . -
const BATCH_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9 ./-]*[A-Za-z0-9])?$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

export function validateField(field: LookupField, raw: string): string | undefined {
  const v = tidy(raw);
  if (CONTROL.test(raw)) return "Remove the hidden characters from this field.";
  switch (field) {
    case "productName":
      if (!v) return "Enter the product name printed on the pack.";
      if (v.length < LIMITS.productName.min) return "Enter at least 2 characters.";
      if (v.length > LIMITS.productName.max) return `Keep the product name under ${LIMITS.productName.max} characters.`;
      return undefined;
    case "batch":
      if (!v) return "Enter the batch number printed after B.No. or Batch No.";
      if (v.length < LIMITS.batch.min) return "Enter at least 2 characters.";
      if (v.length > LIMITS.batch.max) return `Batch numbers are usually short; keep it under ${LIMITS.batch.max} characters.`;
      if (!BATCH_PATTERN.test(v)) return "Use only the letters, numbers, spaces, slashes, dots and hyphens printed on the pack.";
      return undefined;
    case "manufacturer":
      if (v.length > LIMITS.manufacturer.max) return `Keep the manufacturer under ${LIMITS.manufacturer.max} characters.`;
      return undefined;
  }
}

export function validateLookup(
  input: LookupInput,
): { ok: true; request: VerifyRequest } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  for (const f of ["productName", "batch", "manufacturer"] as const) {
    const e = validateField(f, input[f]);
    if (e) errors[f] = e;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  const manufacturer = tidy(input.manufacturer);
  return {
    ok: true,
    request: {
      product_name: tidy(input.productName),
      // Sent as typed (whitespace tidied). Normalisation belongs to the API,
      // which keeps the raw value as evidence.
      batch: tidy(input.batch),
      manufacturer: manufacturer || null,
      expiry: null,
      input_source: "manual",
    },
  };
}
