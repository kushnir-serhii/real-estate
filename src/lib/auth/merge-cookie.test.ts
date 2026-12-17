import { describe, expect, it } from "vitest";
import { MAX_MERGE_IDS, cleanMergeIds, packMergeIds, parseMergeField, unpackMergeIds } from "./merge-cookie";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("merge cookie", () => {
  it("packs and unpacks losslessly, in order", () => {
    const ids = [id(3), id(1), "AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE".toLowerCase(), id(2)];
    expect(unpackMergeIds(packMergeIds(ids))).toEqual(ids);
  });

  it("100 ids fit a 4 KB cookie with room for the name and attributes", () => {
    const ids = Array.from({ length: 100 }, (_, i) => id(i));
    const packed = packMergeIds(ids);
    expect(packed).toHaveLength(3200);
    expect(`dh_merge=${packed}; Path=/auth; Max-Age=600; HttpOnly; SameSite=Lax; Secure`.length).toBeLessThan(3500);
    expect(unpackMergeIds(packed)).toEqual(ids);
  });

  it("caps at 100, drops duplicates and invalid ids", () => {
    const many = Array.from({ length: 150 }, (_, i) => id(i));
    expect(cleanMergeIds(many)).toHaveLength(MAX_MERGE_IDS);
    expect(cleanMergeIds([id(1), id(1), "nope", 5, null, id(2)])).toEqual([id(1), id(2)]);
    expect(unpackMergeIds(packMergeIds(many))).toHaveLength(MAX_MERGE_IDS);
  });

  it("reads garbage as empty", () => {
    for (const value of [undefined, null, "", "xyz", "00", "g".repeat(32), "0".repeat(33), "0".repeat(32 * 101)]) {
      expect(unpackMergeIds(value)).toEqual([]);
    }
  });

  it("parses the form field, ignoring junk and oversized input", () => {
    expect(parseMergeField(`${id(1)},${id(2)},,bad, ${id(3)}`)).toEqual([id(1), id(2)]);
    expect(parseMergeField(undefined)).toEqual([]);
    expect(parseMergeField("a".repeat(5000))).toEqual([]);
  });
});
