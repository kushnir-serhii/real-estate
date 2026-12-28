"use client";

import { ConfirmationModal, useModal } from "@payloadcms/ui";
import { CircleAlert, CircleCheck, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const RESET_URL = "/api/demo/reset";
const MODAL_SLUG = "dh-demo-reset";

type Phase = { status: "idle" } | { status: "done" } | { status: "error" };

/** «Скинути демо-дані»: a confirm step, then POST; the result is announced next to the button. */
export const DemoResetButton = () => {
  const router = useRouter();
  const { openModal } = useModal();
  const [phase, setPhase] = useState<Phase>({ status: "idle" });

  const reset = async () => {
    try {
      const response = await fetch(RESET_URL, { method: "POST" });
      if (!response.ok) throw new Error(`reset failed: ${response.status}`);
      setPhase({ status: "done" });
      router.refresh();
    } catch {
      setPhase({ status: "error" });
    }
  };

  return (
    <div className="dh-stack">
      <div className="dh-row">
        <button
          type="button"
          className="dh-button dh-button--secondary"
          onClick={() => {
            setPhase({ status: "idle" });
            openModal(MODAL_SLUG);
          }}
        >
          <RotateCcw size={18} aria-hidden="true" />
          Скинути демо-дані
        </button>
      </div>
      <p role="status" className="dh-result dh-result--success">
        {phase.status === "done" && (
          <>
            <CircleCheck size={16} aria-hidden="true" />
            Демо-дані скинуто: повернулися початкові об’єкти, статті й заявки.
          </>
        )}
      </p>
      {phase.status === "error" && (
        <p role="alert" className="dh-result dh-result--error">
          <CircleAlert size={16} aria-hidden="true" />
          Не вдалося скинути дані. Спробуйте ще раз.
        </p>
      )}
      <ConfirmationModal
        modalSlug={MODAL_SLUG}
        heading="Скинути демо-дані?"
        body="Усі ваші зміни зникнуть: нові й змінені об’єкти, завантажені фото, статті, сторінки, заявки та розмови з асистентом. Повернуться початкові тестові дані. Облікові записи працівників залишаться."
        cancelLabel="Скасувати"
        confirmLabel="Так, скинути"
        confirmingLabel="Скидаємо…"
        onConfirm={reset}
      />
    </div>
  );
};
