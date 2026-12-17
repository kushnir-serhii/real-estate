/** Shared by the delete-account action and its form (client-safe: no server imports). */

/** What the visitor types to confirm deleting the account (the only confirmation that works with JS off). */
export const DELETE_CONFIRM_WORD = "ВИДАЛИТИ";
export const DELETE_CONFIRM_FIELD = "confirm";

export const isDeleteConfirmed = (value: unknown): boolean =>
  typeof value === "string" && value.trim().toLocaleUpperCase("uk-UA") === DELETE_CONFIRM_WORD;

/**
 * The delete-account form state (`useActionState`). `idle` before the first submit; every error carries the message to
 * show (Ukrainian, plain). Success never returns: the action signs the visitor out and redirects to `/`.
 */
export type DeleteAccountState =
  | { status: "idle" }
  | { status: "error"; reason: "confirm" | "admin" | "failed"; message: string };

export const DELETE_ACCOUNT_IDLE: DeleteAccountState = { status: "idle" };

export const DELETE_ACCOUNT_MESSAGES = {
  confirm: `Щоб підтвердити, введіть слово ${DELETE_CONFIRM_WORD}.`,
  admin: "Цей акаунт має доступ до адмінки, тому його не можна видалити тут. Зверніться до адміністратора.",
  failed: "Не вдалося видалити акаунт. Спробуйте ще раз трохи пізніше.",
} as const;

/** `?error=` of `/sign-in`. */
export const SIGN_IN_ERROR_GOOGLE = "google";
export const SIGN_IN_ERROR_MESSAGE = "Вхід через Google скасовано або не вдався. Спробуйте ще раз";
