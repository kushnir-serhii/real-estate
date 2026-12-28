"use client";

import { ConfirmationModal, FieldError, useField, useModal } from "@payloadcms/ui";
import { Cloud, LayoutDashboard, TriangleAlert } from "lucide-react";
import type { SelectFieldClientProps } from "payload";
import { useEffect, useId, useState } from "react";

import { formatKyivDateTime } from "@/lib/format/format-kyiv-date-time";
import { countObjects } from "@/lib/format/count-objects";
import { sourceSwitchConsequences, type PropertiesMode, type SourceSummary } from "./source-switch-consequences";

const MODAL_SLUG = "dh-source-switch";
const MODES: PropertiesMode[] = ["plektan", "admin"];

const MODE = {
  plektan: {
    name: "Plektan",
    text: "Об’єкти приходять з Plektan із синхронізацією. Тут можна змінити лише тексти для пошуку й позначку «Ексклюзив».",
    Icon: Cloud,
  },
  admin: {
    name: "Цей сайт",
    text: "Об’єкти додають і змінюють тут, в адмінці. Синхронізація з Plektan вимкнена.",
    Icon: LayoutDashboard,
  },
} as const;

const isMode = (value: unknown): value is PropertiesMode => MODES.some((mode) => mode === value);

const readSummary = (body: unknown): SourceSummary | null => {
  if (typeof body !== "object" || body === null || !("mode" in body) || !isMode(body.mode)) return null;
  const counts = (value: unknown) =>
    typeof value === "object" && value !== null && "total" in value && "published" in value
      ? { total: Number(value.total) || 0, published: Number(value.published) || 0 }
      : { total: 0, published: 0 };
  return {
    mode: body.mode,
    lastSyncAt: "lastSyncAt" in body && typeof body.lastSyncAt === "string" ? body.lastSyncAt : null,
    plektan: counts("plektan" in body ? body.plektan : null),
    admin: counts("admin" in body ? body.admin : null),
  };
};

const countsText = ({ total, published }: { total: number; published: number }) =>
  total === 0 ? "немає" : `${countObjects(total)}, на сайті ${published.toLocaleString("uk-UA")}`;

/**
 * `settings.properties_source` (spec 008): where the catalogue is kept. Choosing the other place first shows what will
 * happen to how many properties, then asks to confirm; the change takes effect on «Зберегти».
 */
export const SourceOfTruthField = ({ path, readOnly }: SelectFieldClientProps) => {
  const id = useId();
  const { value, initialValue, setValue, showError } = useField<string>({ potentiallyStalePath: path });
  const { openModal } = useModal();
  const [summary, setSummary] = useState<SourceSummary | null>(null);
  const [target, setTarget] = useState<PropertiesMode | null>(null);

  const current = isMode(value) ? value : "plektan";
  const saved = isMode(initialValue) ? initialValue : current;

  // The counts for the warning; without them the warning still explains, just without numbers.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/cms/globals/settings/source-summary", { credentials: "same-origin" })
      .then(async (response) => (response.ok ? readSummary(await response.json()) : null))
      .then((next) => {
        if (!cancelled && next) setSummary(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = (mode: PropertiesMode) => {
    if (mode === current) return;
    // Back to the saved value needs no warning: nothing will change.
    if (mode === saved) {
      setValue(mode);
      return;
    }
    setTarget(mode);
    openModal(MODAL_SLUG);
  };

  const pending = current !== saved;
  const consequences = sourceSwitchConsequences(target ?? current, summary);

  return (
    <div className="field-type dh-source" id={`field-${path}`}>
      <fieldset className="dh-source__set" aria-describedby={`${id}-hint`}>
        <legend className="field-label">Де ведуться об’єкти</legend>
        <p id={`${id}-hint`} className="dh-muted dh-small">
          Лише в одному місці, інакше об’єкти задвояться.
        </p>
        <FieldError path={path} showError={showError} />
        <div className="dh-source__options">
          {MODES.map((mode) => {
            const { name, text, Icon } = MODE[mode];
            return (
              <label key={mode} className="dh-source__option" data-checked={current === mode ? "" : undefined}>
                <input
                  type="radio"
                  name={`${id}-mode`}
                  value={mode}
                  checked={current === mode}
                  disabled={readOnly}
                  onChange={() => choose(mode)}
                />
                <span className="dh-source__icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <span className="dh-stack dh-stack--tight">
                  <span className="dh-source__name">
                    {name}
                    {saved === mode && <span className="dh-source__now"> · зараз</span>}
                  </span>
                  <span className="dh-muted dh-small">{text}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {summary && (
        <dl className="dh-facts dh-source__facts">
          <div>
            <dt>З Plektan</dt>
            <dd className="dh-num">{countsText(summary.plektan)}</dd>
          </div>
          <div>
            <dt>Створені на сайті</dt>
            <dd className="dh-num">{countsText(summary.admin)}</dd>
          </div>
          <div>
            <dt>Остання синхронізація</dt>
            <dd className="dh-num">
              {summary.lastSyncAt
                ? `${formatKyivDateTime(summary.lastSyncAt).date}, ${formatKyivDateTime(summary.lastSyncAt).time}`
                : "ще не було"}
            </dd>
          </div>
        </dl>
      )}

      {pending && (
        <div className="dh-note dh-note--warning" role="status">
          <TriangleAlert size={18} aria-hidden="true" />
          <div className="dh-stack dh-stack--tight">
            <p>
              Ви обрали «{MODE[current].name}». Це почне діяти, коли ви натиснете «Зберегти»:
            </p>
            <ul className="dh-list">
              {sourceSwitchConsequences(current, summary).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <ConfirmationModal
        modalSlug={MODAL_SLUG}
        heading={`Перемкнути на «${MODE[target ?? current].name}»?`}
        body={
          <ul className="dh-list dh-source__consequences">
            {consequences.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        }
        cancelLabel="Скасувати"
        confirmLabel="Так, перемкнути"
        onConfirm={() => {
          if (target) setValue(target);
        }}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
};
