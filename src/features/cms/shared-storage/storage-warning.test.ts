import { describe, expect, it } from "vitest";

import { ownerDeleteNeedsWarning, removalNeedsWarning, warnings } from "./storage-warning";

describe("shared-storage warning", () => {
  it("asks on removal only for a photo stored on the owner", () => {
    expect(removalNeedsWarning(["a", "b"], "a")).toBe(true);
    // Added in this session and not saved: nothing is deleted on save.
    expect(removalNeedsWarning(["a"], "new")).toBe(false);
    expect(removalNeedsWarning([], null)).toBe(false);
  });

  it("asks on an owner delete unless it is known to have no files", () => {
    expect(ownerDeleteNeedsWarning(0)).toBe(false);
    expect(ownerDeleteNeedsWarning(3)).toBe(true);
    expect(ownerDeleteNeedsWarning(null)).toBe(true);
  });

  it("shows the count only when several photos go at once", () => {
    expect(warnings.mediaDeleted(1).detail).toBeNull();
    expect(warnings.mediaDeleted(2).detail).toBe("Буде видалено 2 фото.");
  });

  it("names what goes with properties and posts", () => {
    expect(warnings.ownersDeleted("property", 1, 3).detail).toBe("Разом з об’єктом буде видалено 3 фото.");
    expect(warnings.ownersDeleted("property", 2, 5).detail).toBe("Разом з 2 об’єктами буде видалено 5 фото.");
    expect(warnings.ownersDeleted("property", 21, null).detail).toBe("Разом з 21 об’єктом буде видалено всі їхні фото.");
    expect(warnings.ownersDeleted("property", 1, null).detail).toBe("Разом з об’єктом буде видалено всі його фото.");
    expect(warnings.ownersDeleted("post", 1, 1).detail).toBe("Разом зі статтею буде видалено обкладинку.");
    expect(warnings.ownersDeleted("post", 3, 2).detail).toBe("Разом з 3 статтями буде видалено 2 обкладинки.");
    expect(warnings.ownersDeleted("post", 5, 5).detail).toBe("Разом з 5 статтями буде видалено 5 обкладинок.");
  });
});
