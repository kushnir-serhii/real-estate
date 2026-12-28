import { describe, expect, it } from "vitest";

import { sourceSwitchConsequences, type SourceSummary } from "./source-switch-consequences";

const summary = (plektan: number, admin: number): SourceSummary => ({
  mode: "plektan",
  lastSyncAt: null,
  plektan: { total: plektan, published: plektan },
  admin: { total: admin, published: 0 },
});

describe("sourceSwitchConsequences", () => {
  it("counts what becomes editable when the site takes over", () => {
    expect(sourceSwitchConsequences("admin", summary(12, 0))[0]).toBe("12 об'єктів з Plektan стануть редагованими тут");
    expect(sourceSwitchConsequences("admin", summary(1, 0))[0]).toBe("1 об'єкт з Plektan стане редагованим тут");
  });

  it("counts the own properties that stay when Plektan takes over", () => {
    expect(sourceSwitchConsequences("plektan", summary(0, 3))[1]).toMatch(/^3 ваші об’єкти лишаться на сайті; їх/);
    expect(sourceSwitchConsequences("plektan", summary(0, 0))[1]).toBe("Об’єктів, створених на сайті, поки немає");
  });

  it("still explains without counts", () => {
    expect(sourceSwitchConsequences("admin", null)).toHaveLength(3);
    expect(sourceSwitchConsequences("plektan", null)[1]).toMatch(/лишаться/);
  });
});
