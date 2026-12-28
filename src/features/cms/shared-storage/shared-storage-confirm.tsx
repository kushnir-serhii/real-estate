"use client";

import { Modal, useModal } from "@payloadcms/ui";
import { TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { STORAGE_WARNING, type StorageWarning } from "./storage-warning";

const MODAL_SLUG = "dh-shared-storage-confirm";
const CANCEL_ID = "dh-shared-storage-cancel";
// One object for the life of the page: faceless-ui lays its focus trap once with it. «Скасувати» gets the focus.
const FOCUS_TRAP = { initialFocus: `#${CANCEL_ID}` };

/** `true` = delete. Without `APP_ENV=development` it resolves `true` at once and nothing is shown. */
type ConfirmStorageDelete = (warning: StorageWarning) => Promise<boolean>;

type SharedStorageContextValue = { enabled: boolean; confirm: ConfirmStorageDelete };

const SharedStorageContext = createContext<SharedStorageContextValue>({
  enabled: false,
  confirm: () => Promise.resolve(true),
});

/** For the guards: whether to ask, and the dialog that asks. */
export const useSharedStorageConfirm = () => useContext(SharedStorageContext);

type Pending = { warning: StorageWarning; resolve: (confirmed: boolean) => void };

type SharedStorageConfirmProps = { children: ReactNode };

/**
 * Rendered by `SharedStorageProvider` only with `APP_ENV=development`: one alert dialog for the whole admin, above
 * Payload's own modals. Esc and «Скасувати» cancel; the focus goes back to what opened it (faceless-ui's focus trap).
 */
export const SharedStorageConfirm = ({ children }: SharedStorageConfirmProps) => {
  const { openModal, closeModal, isModalOpen } = useModal();
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const wasOpen = useRef(false);
  const titleId = useId();
  const textId = useId();
  const open = isModalOpen(MODAL_SLUG);

  const settle = useCallback((confirmed: boolean) => {
    const current = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    current?.resolve(confirmed);
  }, []);

  const confirm = useCallback<ConfirmStorageDelete>(
    (warning) =>
      new Promise<boolean>((resolve) => {
        // A second request while one is open replaces it: the first one is cancelled.
        pendingRef.current?.resolve(false);
        const next = { warning, resolve };
        pendingRef.current = next;
        setPending(next);
        openModal(MODAL_SLUG);
      }),
    [openModal],
  );

  // Closed by Esc (faceless-ui closes the latest modal): that is a cancel.
  useEffect(() => {
    if (open) wasOpen.current = true;
    else if (wasOpen.current) {
      wasOpen.current = false;
      if (pendingRef.current) settle(false);
    }
  }, [open, settle]);

  const answer = (confirmed: boolean) => {
    closeModal(MODAL_SLUG);
    settle(confirmed);
  };

  const value = useMemo(() => ({ enabled: true, confirm }), [confirm]);

  return (
    <SharedStorageContext.Provider value={value}>
      {children}
      {open && pending && (
        <Modal
          slug={MODAL_SLUG}
          className="confirmation-modal dh-storage-confirm"
          closeOnBlur={false}
          focusTrapOptions={FOCUS_TRAP}
          role="alertdialog"
          aria-labelledby={titleId}
          aria-describedby={textId}
        >
          <div className="confirmation-modal__wrapper dh-storage-confirm__panel">
            <div className="confirmation-modal__content dh-storage-confirm__content">
              <h2 id={titleId} className="dh-storage-confirm__title">
                <TriangleAlert size={22} aria-hidden="true" />
                {STORAGE_WARNING.title}
              </h2>
              <div id={textId} className="dh-stack dh-storage-confirm__text">
                <p>{STORAGE_WARNING.body}</p>
                {pending.warning.detail && <p className="dh-storage-confirm__detail">{pending.warning.detail}</p>}
              </div>
            </div>
            <div className="dh-storage-confirm__controls">
              <button id={CANCEL_ID} type="button" className="dh-button dh-button--secondary" onClick={() => answer(false)}>
                {STORAGE_WARNING.cancel}
              </button>
              <button type="button" className="dh-button dh-button--danger" onClick={() => answer(true)}>
                {STORAGE_WARNING.confirm}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </SharedStorageContext.Provider>
  );
};
