/** `POST /api/cms/pages/defaults`: `{}` creates the missing pages, `{ slug }` puts one back to its built-in text. */
export type RestoreResult = { status: "ok"; changed: string[] } | { status: "error"; message: string };

const readChanged = (body: unknown): string[] | null => {
  if (typeof body !== "object" || body === null || !("changed" in body) || !Array.isArray(body.changed)) return null;
  return body.changed.filter((slug): slug is string => typeof slug === "string");
};

const readMessage = (body: unknown): string | null =>
  typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : null;

export const restorePageDefaults = async (slug?: string): Promise<RestoreResult> => {
  try {
    const response = await fetch("/api/cms/pages/defaults", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slug ? { slug } : {}),
    });
    const body: unknown = await response.json().catch(() => null);
    const changed = readChanged(body);
    if (!response.ok || !changed) {
      return { status: "error", message: readMessage(body) ?? "Не вдалося. Спробуйте ще раз." };
    }
    return { status: "ok", changed };
  } catch {
    return { status: "error", message: "Не вдалося зв’язатися із сервером. Перевірте інтернет і спробуйте ще раз." };
  }
};
