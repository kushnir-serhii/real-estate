import type { Where } from "payload";

import { KYIV_TIME_ZONE } from "../format/kyiv-time-zone";
import type { LeadKind } from "./rows";

/**
 * The filters of the lead list in the CMS (spec 007) as a Payload `where`: kind, Kyiv day range, «not delivered»,
 * search by name or phone. Pure and light (no zod, no server code): the admin's client components import it.
 */

export const ADMIN_LEAD_KINDS = ["property_request", "general", "ai"] as const satisfies readonly LeadKind[];

export const SEARCH_MAX_LENGTH = 100;
/** `q` with at least this many digits is a phone search; otherwise a name search. */
export const PHONE_SEARCH_MIN_DIGITS = 3;

export type LeadListFilters = {
  kind?: LeadKind;
  /** `YYYY-MM-DD`, Kyiv time, both ends included. */
  from?: string;
  to?: string;
  q?: string;
  /** Only leads with a failed delivery. */
  failed?: boolean;
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` that is a real calendar date, else undefined. */
export const parseDay = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const match = DATE_RE.exec(value);
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? value : undefined;
};

// ----- Kyiv day bounds -----------------------------------------------------------------------

const kyivFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: KYIV_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** Kyiv offset from UTC (ms) at the given instant. */
const kyivOffsetMs = (utcMs: number): number => {
  const parts: Record<string, number> = {};
  for (const part of kyivFormat.formatToParts(new Date(utcMs))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  const wallAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return wallAsUtc - Math.floor(utcMs / 1000) * 1000;
};

/** UTC instant of 00:00 Kyiv time on `YYYY-MM-DD` (DST-aware). */
const kyivMidnightMs = (isoDay: string): number => {
  const [year, month, day] = isoDay.split("-").map(Number);
  const naive = Date.UTC(year, month - 1, day);
  // Two passes settle the offset when the guess falls on the other side of a DST switch.
  const guess = naive - kyivOffsetMs(naive);
  return naive - kyivOffsetMs(guess);
};

const nextDay = (isoDay: string): string => {
  const [year, month, day] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
};

export type CreatedAtBounds = {
  /** Inclusive, ISO UTC: start of `from` in Kyiv. */
  gte?: string;
  /** Exclusive, ISO UTC: start of the day after `to` in Kyiv. */
  lt?: string;
};

export const kyivDayBounds = (from?: string, to?: string): CreatedAtBounds => ({
  ...(from ? { gte: new Date(kyivMidnightMs(from)).toISOString() } : {}),
  ...(to ? { lt: new Date(kyivMidnightMs(nextDay(to))).toISOString() } : {}),
});

// ----- Where ---------------------------------------------------------------------------------

export const leadListWhere = ({ kind, from, to, q, failed }: LeadListFilters): Where => {
  const and: Where[] = [];
  if (kind) and.push({ kind: { equals: kind } });
  // `from` after `to`: swap, so the range the user typed still returns something.
  const [start, end] = [parseDay(from), parseDay(to)];
  const bounds = start && end && start > end ? kyivDayBounds(end, start) : kyivDayBounds(start, end);
  if (bounds.gte) and.push({ createdAt: { greater_than_equal: bounds.gte } });
  if (bounds.lt) and.push({ createdAt: { less_than: bounds.lt } });
  const search = q?.trim().slice(0, SEARCH_MAX_LENGTH).trim();
  if (search) {
    const digits = search.replace(/\D/g, "");
    and.push(digits.length >= PHONE_SEARCH_MIN_DIGITS ? { phone: { contains: digits } } : { name: { contains: search } });
  }
  if (failed) and.push({ or: [{ plektan_status: { equals: "failed" } }, { telegram_status: { equals: "failed" } }] });
  return { and };
};

// ----- URL ------------------------------------------------------------------------------------

/** The list's own URL keys (next to Payload's `page`, `sort`, `where`…): `?kind=ai&from=…&to=…&q=…&failed=1`. */
export const LEAD_FILTER_KEYS = ["kind", "from", "to", "q", "failed"] as const;

const isLeadKind = (value: unknown): value is LeadKind => ADMIN_LEAD_KINDS.some((kind) => kind === value);

/** The filters from a parsed query string; anything unknown or malformed is dropped, never thrown. */
export const leadFiltersFromQuery = (query: Record<string, unknown> | undefined): LeadListFilters => {
  if (!query) return {};
  const q = typeof query.q === "string" ? query.q.trim().slice(0, SEARCH_MAX_LENGTH) : "";
  return {
    ...(isLeadKind(query.kind) ? { kind: query.kind } : {}),
    ...(parseDay(query.from) ? { from: parseDay(query.from) } : {}),
    ...(parseDay(query.to) ? { to: parseDay(query.to) } : {}),
    ...(q ? { q } : {}),
    ...(query.failed === "1" || query.failed === 1 || query.failed === true ? { failed: true } : {}),
  };
};

export const hasLeadFilters = (filters: LeadListFilters): boolean => Object.keys(filters).length > 0;

/** `admin.baseFilter` of the leads list: the filters in the URL as a `where`, or none. */
export const leadListWhereFromQuery = (query: Record<string, unknown> | undefined): Where | null => {
  const filters = leadFiltersFromQuery(query);
  return hasLeadFilters(filters) ? leadListWhere(filters) : null;
};
