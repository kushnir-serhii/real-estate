import type { Access, CollectionBeforeChangeHook, CollectionConfig } from "payload";

import { adminField, adminOnly, isAdminUser, isStaffUser, type UserRole } from "../access";
import { selectOptions } from "../fields";
import { passwordMailDisabled } from "../endpoints/no-password-mail";
import { keepLastAdminAccount, keepLastAdminRole } from "../hooks/last-admin";

const ROLE_LABELS: Record<UserRole, string> = { admin: "Адміністратор", realtor: "Рієлтор" };

const adminOrSelf: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true;
  return isStaffUser(req.user) && req.user ? { id: { equals: req.user.id } } : false;
};

// The first account on an empty database (the create-first-user screen) must be able to manage the others.
const firstUserIsAdmin: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create") return data;
  const { totalDocs } = await req.payload.count({ collection: "users", req });
  return totalDocs === 0 ? { ...data, role: "admin" } : data;
};

/** Staff: realtors and admins, the only accounts that can open the admin panel. */
export const Users: CollectionConfig = {
  slug: "users",
  labels: { singular: "Працівник", plural: "Працівники" },
  auth: true,
  admin: {
    group: "Люди",
    useAsTitle: "email",
    defaultColumns: ["email", "name", "role"],
    hidden: ({ user }) => user?.collection !== "users" || user.role !== "admin",
  },
  access: {
    admin: ({ req }) => isStaffUser(req.user),
    create: adminOnly,
    read: adminOrSelf,
    update: adminOrSelf,
    delete: adminOnly,
    unlock: adminOnly,
  },
  // No mail service: an admin sets a staff member's new password, and everyone can change their own.
  endpoints: passwordMailDisabled,
  hooks: { beforeChange: [firstUserIsAdmin, keepLastAdminRole], beforeDelete: [keepLastAdminAccount] },
  fields: [
    { name: "name", type: "text", label: "Ім’я" },
    {
      name: "role",
      type: "select",
      label: "Роль",
      required: true,
      defaultValue: "realtor" satisfies UserRole,
      options: selectOptions(ROLE_LABELS),
      access: { create: adminField, update: adminField },
      // Not offered on the create-first-user screen (no one is signed in yet): that account is the admin anyway.
      admin: { condition: (_data, _siblingData, { user }) => Boolean(user) },
    },
  ],
};
