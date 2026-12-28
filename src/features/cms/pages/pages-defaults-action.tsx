"use client";

import { ConfirmationModal, useModal } from "@payloadcms/ui";
import { CircleAlert, CircleCheck, FilePlus2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { isPageSlug } from "@/features/pages/page-paths";
import { PAGE_NAMES } from "./page-labels";
import { restorePageDefaults } from "./restore-defaults";

const MODAL_SLUG = "dh-pages-defaults";

type PagesDefaultsActionProps = { missing: string[] };
type Phase = { status: "idle" } | { status: "done"; created: string[] } | { status: "error"; message: string };

const names = (slugs: string[]) => slugs.map((slug) => (isPageSlug(slug) ? `«${PAGE_NAMES[slug]}»` : slug)).join(", ");

/** «Створити відсутні сторінки» above the pages list: the site shows built-in texts until a page exists here. */
export const PagesDefaultsAction = ({ missing }: PagesDefaultsActionProps) => {
  const router = useRouter();
  const { openModal } = useModal();
  const [phase, setPhase] = useState<Phase>({ status: "idle" });

  const create = async () => {
    const result = await restorePageDefaults();
    if (result.status === "error") {
      setPhase({ status: "error", message: result.message });
      return;
    }
    setPhase({ status: "done", created: result.changed });
    router.refresh();
  };

  return (
    <div className="dh-stack dh-pages-defaults">
      {missing.length > 0 && (
        <div className="dh-note">
          <FilePlus2 size={18} aria-hidden="true" />
          <div className="dh-stack dh-stack--tight">
            <p>
              Ще не створено: {names(missing)}. Поки сторінки немає тут, сайт показує вбудований текст. Створіть її, щоб
              редагувати.
            </p>
            <div className="dh-row">
              <button type="button" className="dh-button" onClick={() => openModal(MODAL_SLUG)}>
                <FilePlus2 size={18} aria-hidden="true" />
                Створити відсутні сторінки
              </button>
            </div>
          </div>
        </div>
      )}
      <p role="status" className="dh-result dh-result--success">
        {phase.status === "done" && (
          <>
            <CircleCheck size={16} aria-hidden="true" />
            {phase.created.length > 0 ? `Створено: ${names(phase.created)}.` : "Усі сторінки вже є."}
          </>
        )}
      </p>
      {phase.status === "error" && (
        <p role="alert" className="dh-result dh-result--error">
          <CircleAlert size={16} aria-hidden="true" />
          {phase.message}
        </p>
      )}
      <ConfirmationModal
        modalSlug={MODAL_SLUG}
        heading="Створити відсутні сторінки?"
        body={`Буде створено ${names(missing)} з вбудованим текстом. Наявні сторінки не зміняться.`}
        cancelLabel="Скасувати"
        confirmLabel="Створити"
        confirmingLabel="Створюємо…"
        onConfirm={create}
      />
    </div>
  );
};
