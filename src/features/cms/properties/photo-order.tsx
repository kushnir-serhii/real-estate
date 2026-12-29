"use client";

import { useField } from "@payloadcms/ui";
import { ArrowLeft, ArrowRight, ImageOff, Star, Trash2 } from "lucide-react";
import type { UploadFieldClientProps } from "payload";
import { useEffect, useRef, useState } from "react";

import { useSharedStorageConfirm } from "@/features/cms/shared-storage/shared-storage-confirm";
import { removalNeedsWarning, warnings } from "@/features/cms/shared-storage/storage-warning";
import { movePhoto } from "./photo-order-moves";

/** What a tile needs from a `property-photos` row. */
type PhotoDoc = { id: string; url: string | null; thumb: string | null; alt: string };
type Loaded = { status: "ready"; doc: PhotoDoc } | { status: "missing" };

const ORDINALS = ["перше", "друге", "третє", "четверте", "п’яте", "шосте", "сьоме", "восьме", "дев’яте", "десяте"];
const ordinal = (index: number) => ORDINALS[index] ?? `${index + 1}-е`;

const idOf = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  return typeof value === "object" && value !== null && "id" in value && typeof value.id === "string" ? value.id : null;
};

const readUrl = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);

/** One row of `GET /api/cms/property-photos` → a tile (the 480px copy as the thumbnail). */
const toDoc = (row: unknown): PhotoDoc | null => {
  if (typeof row !== "object" || row === null || !("id" in row) || typeof row.id !== "string") return null;
  const record: Record<string, unknown> = { ...row };
  const sizes = typeof record.sizes === "object" && record.sizes !== null ? { ...record.sizes } : {};
  const w480 = "w480" in sizes && typeof sizes.w480 === "object" && sizes.w480 !== null ? { ...sizes.w480 } : {};
  const url = readUrl(record.url);
  return {
    id: row.id,
    url,
    thumb: ("url" in w480 ? readUrl(w480.url) : null) ?? url,
    alt: readUrl(record.alt) ?? "",
  };
};

const fetchPhotos = async (ids: string[]): Promise<PhotoDoc[]> => {
  const params = new URLSearchParams({ depth: "0", limit: String(ids.length), "where[id][in]": ids.join(",") });
  const response = await fetch(`/api/cms/property-photos?${params}`, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`photos ${response.status}`);
  const body: unknown = await response.json();
  const docs = typeof body === "object" && body !== null && "docs" in body && Array.isArray(body.docs) ? body.docs : [];
  return docs.map(toDoc).filter((doc): doc is PhotoDoc => doc !== null);
};

/**
 * `beforeInput` of `properties.photos` (spec 008): the photos as a grid in their site order, the first one is the
 * cover. Order by drag and drop (mouse) or with the buttons (keyboard, touch); every move is announced. Payload's own
 * upload controls below add new photos; its plain list is hidden (`admin.css`). Saving the property stores the order.
 */
export const PhotoOrder = ({ path, readOnly }: UploadFieldClientProps) => {
  const { value, initialValue, setValue } = useField<unknown[] | null>({ potentiallyStalePath: path });
  const ids = (Array.isArray(value) ? value : []).map(idOf).filter((id): id is string => id !== null);
  // The photos the property had when it was opened or last saved: only these are deleted on save.
  const savedIds = (Array.isArray(initialValue) ? initialValue : []).map(idOf).filter((id): id is string => id !== null);
  const { enabled: askBeforeDelete, confirm } = useSharedStorageConfirm();
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({});
  const [loadError, setLoadError] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const tileRefs = useRef(new Map<string, HTMLLIElement>());
  const focusAfterMove = useRef<{ id: string; button: string } | null>(null);

  const idsKey = ids.join(",");
  const missingKey = ids.filter((id) => !loaded[id]).join(",");
  useEffect(() => {
    if (!missingKey) return;
    const wanted = missingKey.split(",");
    let cancelled = false;
    fetchPhotos(wanted)
      .then((docs) => {
        if (cancelled) return;
        setLoadError(false);
        setLoaded((current) => {
          const next = { ...current };
          for (const id of wanted) {
            const doc = docs.find((d) => d.id === id);
            next[id] = doc ? { status: "ready", doc } : { status: "missing" };
          }
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [missingKey]);

  // After a move by button the tile re-renders elsewhere: keep the keyboard focus on the same button of that photo.
  useEffect(() => {
    const target = focusAfterMove.current;
    if (!target) return;
    focusAfterMove.current = null;
    const tile = tileRefs.current.get(target.id);
    const button = tile?.querySelector<HTMLButtonElement>(`[data-action="${target.button}"]:not(:disabled)`);
    (button ?? tile?.querySelector<HTMLButtonElement>("button:not(:disabled)"))?.focus();
  }, [idsKey]);

  const apply = (from: number, to: number, button?: string) => {
    const next = movePhoto(ids, from, to);
    if (next === ids) return;
    const id = ids[from];
    if (button) focusAfterMove.current = { id, button };
    setValue(next);
    setAnnouncement(
      to === 0 ? `Фото ${from + 1} тепер головне.` : `Фото ${from + 1} тепер ${ordinal(to)} з ${ids.length}.`,
    );
  };

  const remove = async (index: number) => {
    // `APP_ENV=development`: the bucket is shared with the stable site and the previews (spec 022).
    if (askBeforeDelete && removalNeedsWarning(savedIds, ids[index]) && !(await confirm(warnings.photoRemoved()))) return;
    const next = ids.filter((_, i) => i !== index);
    focusAfterMove.current = next[index] ? { id: next[index], button: "remove" } : next[index - 1] ? { id: next[index - 1], button: "remove" } : null;
    setValue(next);
    setAnnouncement(`Фото ${index + 1} прибрано. Воно видалиться, коли ви збережете об’єкт.`);
  };

  if (ids.length === 0) {
    return (
      <p className="dh-note dh-photos__empty">
        <ImageOff size={18} aria-hidden="true" />
        <span>
          {readOnly
            ? "Фото немає. Їх додають у Plektan, на сайт вони приходять із синхронізацією."
            : "Фото ще немає. Без фото оголошення виглядає гірше, але опублікувати можна й без них. Додайте фото кнопкою нижче: перше стане головним."}
        </span>
      </p>
    );
  }

  return (
    <div className="dh-photos">
      <p className="dh-muted dh-small">
        {readOnly
          ? "Порядок фото задає Plektan. Перше фото — головне."
          : "Перше фото — головне: його видно в каталозі й у пошуку. Перетягніть фото мишею або змініть порядок кнопками зі стрілками. Порядок збережеться разом з об’єктом."}
      </p>
      {loadError && (
        <p role="alert" className="dh-result dh-result--error">
          Не вдалося показати фото. Оновіть сторінку, щоб спробувати ще раз.
        </p>
      )}
      <ol className="dh-photos__grid" aria-label="Фото об’єкта в порядку показу">
        {ids.map((id, index) => {
          const item = loaded[id];
          const number = index + 1;
          const label = `Фото ${number}`;
          return (
            <li
              key={id}
              ref={(node) => {
                if (node) tileRefs.current.set(id, node);
                else tileRefs.current.delete(id);
              }}
              className="dh-photo"
              data-dragging={dragIndex === index ? "" : undefined}
              draggable={!readOnly}
              onDragStart={(event) => {
                setDragIndex(index);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", id);
              }}
              onDragEnd={() => setDragIndex(null)}
              onDragOver={(event) => {
                if (dragIndex !== null) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragIndex !== null) apply(dragIndex, index);
                setDragIndex(null);
              }}
            >
              <div className="dh-photo__media">
                {item?.status === "ready" && item.doc.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the CMS API, sized by CSS
                  <img src={item.doc.thumb} alt={item.doc.alt || label} width={480} height={360} loading="lazy" draggable={false} />
                ) : (
                  <span className="dh-photo__placeholder">
                    <ImageOff size={24} aria-hidden="true" />
                    {item?.status === "missing" ? "Фото недоступне" : "Завантаження…"}
                  </span>
                )}
                <span className="dh-photo__number dh-num" aria-hidden="true">
                  {number}
                </span>
                {index === 0 && (
                  <span className="dh-photo__cover">
                    <Star size={14} aria-hidden="true" />
                    Головне
                  </span>
                )}
              </div>
              {!readOnly && (
                <div className="dh-photo__actions">
                  <button
                    type="button"
                    className="dh-button dh-button--ghost dh-button--icon"
                    data-action="earlier"
                    aria-label={`${label}: перемістити раніше`}
                    title="Раніше"
                    disabled={index === 0}
                    onClick={() => apply(index, index - 1, "earlier")}
                  >
                    <ArrowLeft size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="dh-button dh-button--ghost dh-button--icon"
                    data-action="later"
                    aria-label={`${label}: перемістити пізніше`}
                    title="Пізніше"
                    disabled={index === ids.length - 1}
                    onClick={() => apply(index, index + 1, "later")}
                  >
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                  {index > 0 && (
                    <button
                      type="button"
                      className="dh-button dh-button--ghost dh-button--icon"
                      data-action="cover"
                      aria-label={`${label}: зробити головним`}
                      title="Зробити головним"
                      onClick={() => apply(index, 0, "later")}
                    >
                      <Star size={18} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="dh-button dh-button--ghost dh-button--icon dh-photo__remove"
                    data-action="remove"
                    aria-label={`${label}: прибрати з об’єкта`}
                    title="Прибрати"
                    onClick={() => void remove(index)}
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p role="status" className="dh-visually-hidden">
        {announcement}
      </p>
    </div>
  );
};
