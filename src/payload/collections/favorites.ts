import type { CollectionConfig } from "payload";

import { isCustomerUser, nobody, ownedByCustomer } from "../access";
import { enforceFavoritesLimit } from "../hooks/favorites-limit";

/**
 * A customer's saved properties: one row per pair, like the old `favorites` table. A separate collection rather than a
 * list on the customer: adding and removing never rewrite the whole list (two devices can't overwrite each other),
 * the pair is unique in the database and each row has its own date. Only the owner reads and writes rows.
 */
export const Favorites: CollectionConfig = {
  slug: "favorites",
  labels: { singular: "Збережений об’єкт", plural: "Збережені об’єкти" },
  admin: { hidden: true },
  access: {
    create: ({ req }) => isCustomerUser(req.user),
    read: ownedByCustomer("customer"),
    update: nobody,
    delete: ownedByCustomer("customer"),
  },
  indexes: [{ fields: ["customer", "property"], unique: true }],
  hooks: {
    // A customer can only save for themselves, whatever the request says.
    beforeValidate: [
      ({ data, req }) => (req.user && isCustomerUser(req.user) ? { ...data, customer: req.user.id } : data),
    ],
    beforeChange: [enforceFavoritesLimit],
  },
  lockDocuments: false,
  fields: [
    { name: "customer", type: "relationship", relationTo: "customers", label: "Відвідувач", required: true, index: true },
    { name: "property", type: "relationship", relationTo: "properties", label: "Об’єкт", required: true, index: true },
  ],
};
