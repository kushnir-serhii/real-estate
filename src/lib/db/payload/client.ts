import "server-only";
import { getPayload, type Payload } from "payload";
import config from "@/payload.config";

/** The Local API of this process (Payload keeps one instance). */
export const getCms = (): Promise<Payload> => getPayload({ config });

/** A relationship value: the id itself, or the id of the populated document. */
export const idOf = (value: string | { id: string } | null | undefined): string | null =>
  value === null || value === undefined ? null : typeof value === "string" ? value : value.id;

/** The populated document, or null when it wasn't (not readable with these access rules). */
export const populated = <Doc extends { id: string }>(value: string | Doc | null | undefined): Doc | null =>
  value !== null && typeof value === "object" ? value : null;
