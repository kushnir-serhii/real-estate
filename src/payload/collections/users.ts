import type { Access, CollectionBeforeChangeHook, CollectionConfig, FieldAccess } from "payload";

import { isAdminUser, isStaffUser, type UserRole } from "../access";

const ROLE_LABELS: Record<UserRole, string> = { admin: "Адміністратор", realtor: "Рієлтор" };

const adminOnly: Access = ({ req }) => isAdminUser(req.user);

const adminOrSelf: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true;
  return isStaffUser(req.user) && req.user ? { id: { equals: req.user.id } } : false;
};

const adminField: FieldAccess = ({ req }) => isAdminUser(req.user);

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
    useAsTitle: "email",
    defaultColumns: ["email", "name", "role"],
    hidden: ({ user }) => user?.role !== "admin",
  },
  access: {
    admin: ({ req }) => isStaffUser(req.user),
    create: adminOnly,
    read: adminOrSelf,
    update: adminOrSelf,
    delete: adminOnly,
    unlock: adminOnly,
  },
  hooks: { beforeChange: [firstUserIsAdmin] },
  fields: [
    { name: "name", type: "text", label: "Ім’я" },
    {
      name: "role",
      type: "select",
      label: "Роль",
      required: true,
      defaultValue: "realtor" satisfies UserRole,
      options: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
      access: { create: adminField, update: adminField },
      // Not offered on the create-first-user screen (no one is signed in yet): that account is the admin anyway.
      admin: { condition: (_data, _siblingData, { user }) => Boolean(user) },
    },
  ],
};
