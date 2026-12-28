import { describe, expect, it } from "vitest";

import { isAdminUser, isStaffUser } from "./access";

// Only the fields the helpers read; a full Payload user isn't needed.
const user = (collection: string, role?: string) => ({ collection, role }) as unknown as Parameters<typeof isStaffUser>[0];

describe("Payload access", () => {
  it("lets staff in and keeps user management for admins", () => {
    expect(isStaffUser(user("users", "admin"))).toBe(true);
    expect(isStaffUser(user("users", "realtor"))).toBe(true);
    expect(isAdminUser(user("users", "admin"))).toBe(true);
    expect(isAdminUser(user("users", "realtor"))).toBe(false);
  });

  it("never lets in anonymous requests or another auth collection, whatever its role says", () => {
    expect(isStaffUser(null)).toBe(false);
    expect(isStaffUser(user("customers", "admin"))).toBe(false);
    expect(isAdminUser(user("customers", "admin"))).toBe(false);
  });
});
