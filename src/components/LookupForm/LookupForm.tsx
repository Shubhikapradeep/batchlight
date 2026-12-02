"use client";

import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { VerifyRequest } from "@/lib/api/types";
import { LIMITS, validateField, validateLookup, type FieldErrors, type LookupField, type LookupInput } from "@/lib/validation";
import styles from "./LookupForm.module.css";

export interface LookupFormProps {
  pending: boolean;
  onSubmit: (request: VerifyRequest) => void;
  onCancel?: () => void;
  /** Called as the batch is typed, so the illustration can print it. */
  onBatchChange?: (batch: string) => void;
}

const ORDER: LookupField[] = ["productName", "batch", "manufacturer"];

export function LookupForm({ pending, onSubmit, onCancel, onBatchChange }: LookupFormProps) {
  const uid = useId();
  const [values, setValues] = useState<LookupInput>({ productName: "", batch: "", manufacturer: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const refs = {
    productName: useRef<HTMLInputElement>(null),
    batch: useRef<HTMLInputElement>(null),
    manufacturer: useRef<HTMLInputElement>(null),
  };

  const ids = (f: LookupField) => ({ input: `${uid}-${f}`, hint: `${uid}-${f}-hint`, error: `${uid}-${f}-error` });

  function update(field: LookupField, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    if (field === "batch") onBatchChange?.(value);
    if (submitted) setErrors((e) => ({ ...e, [field]: validateField(field, value) }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setSubmitted(true);
    const result = validateLookup(values);
    if (!result.ok) {
      setErrors(result.errors);
      const first = ORDER.find((f) => result.errors[f]);
      if (first) refs[first].current?.focus();
      return;
    }
    setErrors({});
    onSubmit(result.request);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key === "Escape" && pending && onCancel) {
      e.preventDefault();
      onCancel();
    }
  }

  const field = (f: LookupField, label: string, hint: string, opts: { optional?: boolean; mono?: boolean; max: number }) => {
    const i = ids(f);
    const err = errors[f];
    return (
      <div className={styles.field} data-field={f}>
        <label htmlFor={i.input} className={styles.label}>
          {label}
          {opts.optional && <span className={styles.optional}>Optional</span>}
        </label>
        <input
          ref={refs[f]}
          id={i.input}
          name={f}
          className={opts.mono ? `${styles.input} ${styles.mono}` : styles.input}
          value={values[f]}
          onChange={(e) => update(f, e.target.value)}
          readOnly={pending}
          maxLength={opts.max + 20}
          autoComplete="off"
          spellCheck={false}
          autoCapitalize={opts.mono ? "characters" : "words"}
          aria-invalid={err ? true : undefined}
          aria-required={opts.optional ? undefined : true}
          aria-describedby={err ? `${i.error} ${i.hint}` : i.hint}
        />
        <p id={i.hint} className={styles.hint}>
          {hint}
        </p>
        {err && (
          <p id={i.error} className={styles.error}>
            {err}
          </p>
        )}
      </div>
    );
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate aria-busy={pending} aria-label="Check a batch">
      <div className={styles.fields}>
        {field("productName", "Product name", "As printed on the pack, with strength if shown.", { max: LIMITS.productName.max })}
        {field("batch", "Batch number", "Printed after B.No. or Batch No., usually near the expiry date.", {
          mono: true,
          max: LIMITS.batch.max,
        })}
        {field("manufacturer", "Manufacturer", "The name after Mfd. by or Mfg. by.", {
          optional: true,
          max: LIMITS.manufacturer.max,
        })}
      </div>
      <div className={styles.actions}>
        {/* aria-disabled, not disabled: a disabled button drops keyboard focus
            to the page body, which would lose Escape-to-cancel. */}
        <button type="submit" className={styles.primary} aria-disabled={pending || undefined}>
          {pending && <span className={styles.spinner} aria-hidden="true" />}
          {pending ? "Checking records…" : "Check official alerts"}
        </button>
        {pending && onCancel && (
          <button type="button" className={styles.secondary} onClick={onCancel}>
            Cancel
          </button>
        )}
        <p className={styles.note}>
          Checks indexed official alerts only. No account needed, and this page does not save what you enter.
        </p>
      </div>
    </form>
  );
}
