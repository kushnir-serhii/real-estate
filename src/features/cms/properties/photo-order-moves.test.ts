import { describe, expect, it } from "vitest";

import { movePhoto } from "./photo-order-moves";

describe("movePhoto", () => {
  const ids = ["a", "b", "c", "d"];

  it("moves earlier, later and to the cover", () => {
    expect(movePhoto(ids, 2, 1)).toEqual(["a", "c", "b", "d"]);
    expect(movePhoto(ids, 0, 1)).toEqual(["b", "a", "c", "d"]);
    expect(movePhoto(ids, 3, 0)).toEqual(["d", "a", "b", "c"]);
  });

  it("clamps the target and returns the same list for a no-op", () => {
    expect(movePhoto(ids, 1, 99)).toEqual(["a", "c", "d", "b"]);
    expect(movePhoto(ids, 0, -1)).toBe(ids);
    expect(movePhoto(ids, 7, 0)).toBe(ids);
  });
});
