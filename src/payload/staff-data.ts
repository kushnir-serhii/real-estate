// Relative imports only: the Payload CLI loads this file too.
/** Small helpers of the hooks that check what staff type into a form. */

export type FieldError = { path: string; message: string };

/** A trimmed value, "" as null; `undefined` stays (the field wasn't sent). */
export const trimmed = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  const text = value.trim();
  return text === "" ? null : text;
};
