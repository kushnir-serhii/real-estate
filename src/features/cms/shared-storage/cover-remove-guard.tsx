"use client";

import { useFormFields } from "@payloadcms/ui";
import { useRef } from "react";

import { useSharedStorageConfirm } from "./shared-storage-confirm";
import { removalNeedsWarning, warnings } from "./storage-warning";
import { useClickGuard } from "./use-click-guard";

const idOf = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  return typeof value === "object" && value !== null && "id" in value && typeof value.id === "string" ? value.id : null;
};

type CoverRemoveGuardProps = { path: string };

/**
 * `afterInput` of `posts.cover` (spec 022, `APP_ENV=development`): a stored cover taken off the post is deleted on save
 * (to clear it or to pick another), so Payload's «×» on it waits for the shared-storage dialog. A cover picked in
 * this session and not saved yet is never deleted: no question then.
 */
export const CoverRemoveGuard = ({ path }: CoverRemoveGuardProps) => {
  const { enabled, confirm } = useSharedStorageConfirm();
  const field = useFormFields(([fields]) => fields[path]);
  const marker = useRef<HTMLSpanElement>(null);
  const saved = idOf(field?.initialValue);
  const current = idOf(field?.value);

  useClickGuard({
    enabled: enabled && removalNeedsWarning(saved === null ? [] : [saved], current),
    match: (target) => {
      const button = target.closest<HTMLElement>(".upload-relationship-details__remove");
      const scope = marker.current?.closest(".field-type");
      return button && scope?.contains(button) ? button : null;
    },
    guard: () => confirm(warnings.coverRemoved()),
  });

  return enabled ? <span ref={marker} hidden /> : null;
};
