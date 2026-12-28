import type { Access, CollectionConfig } from "payload";

import { adminField, adminOnly, isAdminUser, isCustomerUser } from "../access";
import { passwordMailDisabled } from "../endpoints/no-password-mail";

const adminOrOwnAccount: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true;
  return req.user && isCustomerUser(req.user) ? { id: { equals: req.user.id } } : false;
};

/**
 * Site visitors with a personal account (spec 019; Google sign-in comes with spec 024). They can never open the admin.
 * Accounts are made by server code only (`overrideAccess`), never through REST.
 */
export const Customers: CollectionConfig = {
  slug: "customers",
  labels: { singular: "Відвідувач", plural: "Відвідувачі" },
  auth: true,
  admin: {
    group: "Люди",
    useAsTitle: "email",
    defaultColumns: ["email", "name", "createdAt"],
    hidden: ({ user }) => user?.collection !== "users" || user.role !== "admin",
  },
  access: {
    admin: () => false,
    create: adminOnly,
    read: adminOrOwnAccount,
    update: adminOrOwnAccount,
    delete: adminOrOwnAccount,
    unlock: adminOnly,
  },
  // Payload's own `first-register` creates the first account of an auth collection without any access check.
  // A custom endpoint with the same path takes its place.
  endpoints: [
    { path: "/first-register", method: "post", handler: () => new Response(null, { status: 403 }) },
    ...passwordMailDisabled,
  ],
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: "favorites", where: { customer: { equals: id } }, req });
      },
    ],
  },
  fields: [
    { name: "name", type: "text", label: "Ім’я" },
    {
      name: "session_version",
      type: "number",
      label: "Номер сеансу",
      defaultValue: 0,
      required: true,
      admin: { readOnly: true, description: "Зростає, коли відвідувач виходить на всіх пристроях." },
      access: { read: adminField, create: adminField, update: adminField },
    },
  ],
};
