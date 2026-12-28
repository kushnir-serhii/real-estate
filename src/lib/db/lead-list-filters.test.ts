import { describe, expect, it } from "vitest";
import { kyivDayBounds, leadFiltersFromQuery, leadListWhere, leadListWhereFromQuery, parseDay } from "./lead-list-filters";

describe("leadListWhere", () => {
  it("is empty without filters", () => {
    expect(leadListWhere({})).toEqual({ and: [] });
    expect(leadListWhere({ q: "   ", from: "2026-02-30" })).toEqual({ and: [] });
  });

  it("filters by kind, Kyiv days (swapped when reversed) and failed deliveries", () => {
    expect(leadListWhere({ kind: "ai", from: "2026-01-16", to: "2026-01-15", failed: true })).toEqual({
      and: [
        { kind: { equals: "ai" } },
        { createdAt: { greater_than_equal: "2026-01-14T22:00:00.000Z" } },
        { createdAt: { less_than: "2026-01-16T22:00:00.000Z" } },
        { or: [{ plektan_status: { equals: "failed" } }, { telegram_status: { equals: "failed" } }] },
      ],
    });
  });

  it("searches the phone by digits, otherwise the name", () => {
    expect(leadListWhere({ q: "+38 (067) 1" })).toEqual({ and: [{ phone: { contains: "380671" } }] });
    expect(leadListWhere({ q: " Олена " })).toEqual({ and: [{ name: { contains: "Олена" } }] });
  });

  it("reads real dates only", () => {
    expect(parseDay("2026-10-01")).toBe("2026-10-01");
    expect(parseDay("yesterday")).toBeUndefined();
  });
});

describe("kyivDayBounds", () => {
  it("winter (UTC+2) and summer (UTC+3)", () => {
    expect(kyivDayBounds("2026-01-15", "2026-01-15")).toEqual({
      gte: "2026-01-14T22:00:00.000Z",
      lt: "2026-01-15T22:00:00.000Z",
    });
    expect(kyivDayBounds("2026-07-01", "2026-07-01")).toEqual({
      gte: "2026-06-30T21:00:00.000Z",
      lt: "2026-07-01T21:00:00.000Z",
    });
  });

  it("spring forward on 2026-03-29 (day is 23h)", () => {
    expect(kyivDayBounds("2026-03-29", "2026-03-29")).toEqual({
      gte: "2026-03-28T22:00:00.000Z",
      lt: "2026-03-29T21:00:00.000Z",
    });
    expect(kyivDayBounds("2026-03-30").gte).toBe("2026-03-29T21:00:00.000Z");
  });

  it("fall back on 2026-10-25 (day is 25h)", () => {
    expect(kyivDayBounds("2026-10-25", "2026-10-25")).toEqual({
      gte: "2026-10-24T21:00:00.000Z",
      lt: "2026-10-25T22:00:00.000Z",
    });
  });

  it("crosses month and year ends; open ends are omitted", () => {
    expect(kyivDayBounds(undefined, "2026-12-31")).toEqual({ lt: "2026-12-31T22:00:00.000Z" });
    expect(kyivDayBounds()).toEqual({});
  });
});

describe("leadFiltersFromQuery", () => {
  it("keeps only valid values", () => {
    expect(
      leadFiltersFromQuery({ kind: "ai", from: "2026-02-30", to: "2026-03-01", q: "  Олена ", failed: "1", page: "2" }),
    ).toEqual({ kind: "ai", to: "2026-03-01", q: "Олена", failed: true });
    expect(leadFiltersFromQuery({ kind: "spam", failed: "0", q: "   " })).toEqual({});
    expect(leadFiltersFromQuery(undefined)).toEqual({});
  });

  it("gives no where without filters", () => {
    expect(leadListWhereFromQuery({ page: "1", sort: "-createdAt" })).toBeNull();
    expect(leadListWhereFromQuery({ failed: "1" })).toEqual(leadListWhere({ failed: true }));
  });
});
