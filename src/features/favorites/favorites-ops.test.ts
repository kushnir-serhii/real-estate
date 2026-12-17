import { describe, expect, it } from "vitest";
import { applyOp, replayOps, revertOp } from "./favorites-ops";

describe("favorites ops", () => {
  it("add makes the id the newest, remove drops it, the cap drops the oldest", () => {
    expect(applyOp(["a", "b"], { kind: "add", id: "c" })).toEqual(["c", "a", "b"]);
    expect(applyOp(["a", "b"], { kind: "add", id: "b" })).toEqual(["b", "a"]);
    expect(applyOp(["a", "b"], { kind: "remove", id: "a" })).toEqual(["b"]);
    expect(applyOp(["a", "b"], { kind: "add", id: "c" }, 2)).toEqual(["c", "a"]);
  });

  it("replays the unseen ops in order", () => {
    expect(replayOps(["x"], [{ kind: "add", id: "a" }, { kind: "remove", id: "x" }, { kind: "add", id: "b" }])).toEqual(["b", "a"]);
  });

  it("reverts one toggle: a failed add leaves, a failed remove returns to its place", () => {
    expect(revertOp(["c", "a"], { kind: "add", id: "c" }, -1)).toEqual(["a"]);
    expect(revertOp(["b", "d"], { kind: "remove", id: "c" }, 1)).toEqual(["b", "c", "d"]);
    expect(revertOp(["b"], { kind: "remove", id: "c" }, 9)).toEqual(["b", "c"]);
    expect(revertOp(["c", "b"], { kind: "remove", id: "c" }, 1)).toEqual(["c", "b"]);
  });
});
