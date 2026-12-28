// Relative imports only: the Payload CLI loads this file too.
import type { Access, FieldAccess, PayloadRequest } from "payload";

import { canCreateProperty, type PropertiesMode } from "../lib/db/property-permissions";
import { isAdminUser, isStaffUser } from "./access";

/**
 * The source of truth (`settings.properties_source`): who the catalogue belongs to. Server code (sync, seed) passes
 * `overrideAccess` and is not bound by any of this.
 */

// One read per request: an edit form asks once per field.
const reads = new WeakMap<PayloadRequest, Promise<PropertiesMode>>();

export const getPropertiesMode = (req: PayloadRequest): Promise<PropertiesMode> => {
  let mode = reads.get(req);
  if (!mode) {
    mode = req.payload
      .findGlobal({ slug: "settings", depth: 0, overrideAccess: true, req })
      .then((settings) => settings.properties_source);
    reads.set(req, mode);
  }
  return mode;
};

const adminMode = async (req: PayloadRequest): Promise<boolean> => canCreateProperty(await getPropertiesMode(req));

/** Staff, and only while the catalogue is kept on the site. */
export const staffInAdminMode: Access = async ({ req }) => isStaffUser(req.user) && (await adminMode(req));
export const staffFieldInAdminMode: FieldAccess = async ({ req }) => isStaffUser(req.user) && (await adminMode(req));

/** Publishing and hiding: always while the site keeps the catalogue; in Plektan mode only for properties made here. */
export const publishField: FieldAccess = async ({ req, doc }) =>
  isStaffUser(req.user) && (!doc || doc.source === "admin" || (await adminMode(req)));

/** Only a never-published draft can be deleted; a published property can only be hidden. */
export const deleteDraft: Access = async ({ req }) =>
  isAdminUser(req.user) && (await adminMode(req)) ? { published_at: { exists: false } } : false;
