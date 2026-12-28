import type { NumberField, SelectField } from "payload";

/** Small field builders shared by the collections. */

export const selectOptions = <Value extends string>(labels: Record<Value, string>): { value: Value; label: string }[] =>
  // Object.keys widens to string[]; the keys of a Record<Value, …> are its values.
  (Object.keys(labels) as Value[]).map((value) => ({ value, label: labels[value] }));

/** Whole number, zero or more (`bigint`/`int … check (>= 0)` in the old schema). */
export const wholeNumber = (name: string, label: string, extra: Partial<Pick<NumberField, "index" | "admin" | "access">> = {}) =>
  ({
    name,
    label,
    type: "number",
    ...extra,
    validate: (value: number | number[] | null | undefined) =>
      value === null || value === undefined || (typeof value === "number" && Number.isInteger(value) && value >= 0)
        ? true
        : "Вкажіть ціле число, не менше нуля",
  }) as NumberField; // `validate` widens the union of single and many-number fields.

export const SOURCE_LABELS = { plektan: "Plektan", admin: "Створено на сайті" } as const;

export const sourceField = (extra: Partial<Pick<SelectField, "defaultValue" | "admin" | "access">> = {}) =>
  ({
    name: "source",
    label: "Звідки запис",
    type: "select",
    required: true,
    defaultValue: "admin",
    options: selectOptions(SOURCE_LABELS),
    ...extra,
  }) as SelectField; // The spread of a union-typed property widens the type.
