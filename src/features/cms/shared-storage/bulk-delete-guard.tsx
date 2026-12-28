"use client";

import { useSelection } from "@payloadcms/ui";

import { fetchOwnedMediaCount } from "./fetch-owned-media-count";
import { useSharedStorageConfirm } from "./shared-storage-confirm";
import { ownerDeleteNeedsWarning, warnings, type MediaOwner } from "./storage-warning";
import { useClickGuard } from "./use-click-guard";

type BulkDeleteGuardProps = {
  /** `media` = the rows are the files; an owner deletes its files in `beforeDelete`. */
  kind: "media" | MediaOwner;
};

/**
 * `admin.components.beforeListTable` (spec 022, `APP_ENV=development`): holds the «Підтвердити» of Payload's bulk
 * delete confirm (modal `confirm-delete-many-docs`) until the shared-storage dialog answers, with the number of files.
 * Renders nothing.
 */
export const BulkDeleteGuard = ({ kind }: BulkDeleteGuardProps) => {
  const { enabled, confirm } = useSharedStorageConfirm();
  const { selectAll, selectedIDs, count } = useSelection();
  // «Обрати всі» across pages has no ids: Payload deletes by the list's query.
  const allAvailable = String(selectAll) === "allAvailable";
  const rows = allAvailable ? count : selectedIDs.length;

  useClickGuard({
    enabled,
    match: (target) => {
      const button = target.closest<HTMLElement>("#confirm-action");
      return button?.closest('[id$="confirm-delete-many-docs"]') ? button : null;
    },
    guard: async () => {
      if (kind === "media") return confirm(warnings.mediaDeleted(rows));
      const files = allAvailable ? null : await fetchOwnedMediaCount(kind, selectedIDs.map(String));
      return ownerDeleteNeedsWarning(files) ? confirm(warnings.ownersDeleted(kind, rows, files)) : true;
    },
  });

  return null;
};
