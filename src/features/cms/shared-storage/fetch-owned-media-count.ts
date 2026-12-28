import { OWNED_MEDIA, type MediaOwner } from "./storage-warning";

/** How many files go with these owners (`GET /api/cms/<media>/count`); `null` when it can't be told: then the dialog asks anyway. */
export const fetchOwnedMediaCount = async (owner: MediaOwner, ids: readonly string[]): Promise<number | null> => {
  const { collection, field } = OWNED_MEDIA[owner];
  try {
    const params = new URLSearchParams({ [`where[${field}][in]`]: ids.join(",") });
    const response = await fetch(`/api/cms/${collection}/count?${params}`, { credentials: "same-origin" });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null && "totalDocs" in body && typeof body.totalDocs === "number"
      ? body.totalDocs
      : null;
  } catch {
    return null;
  }
};
