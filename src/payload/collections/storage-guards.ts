/**
 * The shared-storage warning (spec 022): with `APP_ENV=development` the admin asks before a staff step deletes photo
 * files; elsewhere these components render nothing. Paths are relative to `src/`.
 */

type GuardKind = "media" | "property" | "post";

const DIR = "/features/cms/shared-storage";

/** `admin.components` of a collection whose deletes take photo files with them. */
export const deleteGuards = (kind: GuardKind) => ({
  beforeListTable: [{ path: `${DIR}/bulk-delete-guard#BulkDeleteGuard`, clientProps: { kind } }],
  edit: { beforeDocumentControls: [{ path: `${DIR}/document-delete-guard#DocumentDeleteGuard`, clientProps: { kind } }] },
});

/** `afterInput` of an upload field whose old file is deleted when it is taken off. */
export const COVER_REMOVE_GUARD = `${DIR}/cover-remove-guard#CoverRemoveGuard`;
