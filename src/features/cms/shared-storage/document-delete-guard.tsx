"use client";

import { useDocumentInfo } from "@payloadcms/ui";
import { useRef } from "react";

import { fetchOwnedMediaCount } from "./fetch-owned-media-count";
import { useSharedStorageConfirm } from "./shared-storage-confirm";
import { ownerDeleteNeedsWarning, warnings, type MediaOwner } from "./storage-warning";
import { useClickGuard } from "./use-click-guard";

type DocumentDeleteGuardProps = {
  /** `media` = the document is the file; an owner deletes its files in `beforeDelete`. */
  kind: "media" | MediaOwner;
};

/**
 * `admin.components.edit.beforeDocumentControls` (spec 022, `APP_ENV=development`). Payload 3.97 has no slot for the
 * delete button or its confirm, so this holds the «Підтвердити» of Payload's own «Видалити» confirm (modal
 * `delete-<id>`) until the shared-storage dialog answers. In a photo document it also asks before «прибрати» the
 * stored file (a replaced file is deleted on save). Renders an empty marker only.
 */
export const DocumentDeleteGuard = ({ kind }: DocumentDeleteGuardProps) => {
  const { enabled, confirm } = useSharedStorageConfirm();
  const { id } = useDocumentInfo();
  const marker = useRef<HTMLSpanElement>(null);
  const docId = id === undefined || id === null ? null : String(id);

  useClickGuard({
    enabled: enabled && docId !== null,
    match: (target) => {
      const button = target.closest<HTMLElement>("#confirm-action");
      return button?.closest(`[id="delete-${docId}"]`) ? button : null;
    },
    guard: async () => {
      if (kind === "media") return confirm(warnings.mediaDeleted(1));
      const files = await fetchOwnedMediaCount(kind, docId === null ? [] : [docId]);
      return ownerDeleteNeedsWarning(files) ? confirm(warnings.ownersDeleted(kind, 1, files)) : true;
    },
  });

  // Payload's «×» next to the stored file of this document (the edit view or its drawer).
  useClickGuard({
    enabled: enabled && kind === "media" && docId !== null,
    match: (target) => {
      const button = target.closest<HTMLElement>(".file-details__remove");
      const scope = marker.current?.closest(".collection-edit");
      return button && scope?.contains(button) ? button : null;
    },
    guard: () => confirm(warnings.fileReplaced()),
  });

  return enabled ? <span ref={marker} hidden /> : null;
};
