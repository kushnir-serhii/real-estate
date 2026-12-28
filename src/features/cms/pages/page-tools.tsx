"use client";

import { ConfirmationModal, useDocumentInfo, useFormFields, useModal } from "@payloadcms/ui";
import { CircleAlert, ExternalLink, RotateCcw } from "lucide-react";
import { useState } from "react";

import { isPageSlug, PAGE_PATHS } from "@/features/pages/page-paths";
import { PAGE_CONTENT_HINTS, PAGE_NAMES } from "./page-labels";
import { restorePageDefaults } from "./restore-defaults";

const MODAL_SLUG = "dh-page-restore";

/**
 * A `ui` field in the sidebar of a page (spec 009): which page of the site it is, a link to it and «Відновити типовий
 * текст» with a confirm step. The restored page is reloaded, so the form shows the stored text.
 */
export const PageTools = () => {
  const { id } = useDocumentInfo();
  const slug = useFormFields(([fields]) => fields.slug?.value);
  const { openModal } = useModal();
  const [error, setError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const page = typeof slug === "string" && isPageSlug(slug) ? slug : null;
  if (!page) return <p className="dh-muted dh-small">Адреса — одна з: home, about, contacts, privacy.</p>;

  const restore = async () => {
    setError(null);
    setRestoring(true);
    const result = await restorePageDefaults(page);
    if (result.status === "ok") {
      window.location.reload();
      return;
    }
    setRestoring(false);
    setError(result.message);
  };

  return (
    <div className="dh-stack dh-page-tools">
      <p className="dh-page-tools__name">{PAGE_NAMES[page]}</p>
      <p className="dh-muted dh-small">{PAGE_CONTENT_HINTS[page]}</p>
      <a href={PAGE_PATHS[page]} target="_blank" rel="noopener noreferrer" className="dh-link dh-out-link">
        Відкрити на сайті
        <ExternalLink size={14} aria-hidden="true" />
        <span className="dh-visually-hidden"> (відкриється в новій вкладці)</span>
      </a>
      {id && (
        <>
          <button
            type="button"
            className="dh-button dh-button--secondary"
            disabled={restoring}
            onClick={() => openModal(MODAL_SLUG)}
          >
            <RotateCcw size={18} aria-hidden="true" />
            Відновити типовий текст
          </button>
          <p role="status" className="dh-result dh-result--info">
            {restoring ? "Відновлюємо…" : ""}
          </p>
          {error && (
            <p role="alert" className="dh-result dh-result--error">
              <CircleAlert size={16} aria-hidden="true" />
              {error}
            </p>
          )}
          <ConfirmationModal
            modalSlug={MODAL_SLUG}
            heading="Відновити типовий текст?"
            body={`Заголовок, текст і поля для пошуку сторінки «${PAGE_NAMES[page]}» повернуться до вбудованих. Ваші зміни зникнуть, зокрема ще не збережені.`}
            cancelLabel="Скасувати"
            confirmLabel="Так, відновити"
            confirmingLabel="Відновлюємо…"
            onConfirm={restore}
          />
        </>
      )}
    </div>
  );
};
