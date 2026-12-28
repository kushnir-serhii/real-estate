"use client";

import { useFormFields } from "@payloadcms/ui";
import { CircleAlert, ImageOff } from "lucide-react";
import type { UIFieldClientProps } from "payload";

type PropertyPublishCheckProps = UIFieldClientProps & { soldPageDays: number };

const filled = (value: unknown) => (typeof value === "string" ? value.trim() !== "" : value !== null && value !== undefined);

/** What publishing needs (spec 008): the server refuses without these; photos are advice only. */
const REQUIREMENTS = [
  { field: "title", label: "Назва" },
  { field: "deal", label: "Угода" },
  { field: "property_type", label: "Тип" },
  { field: "locality", label: "Населений пункт" },
] as const;

/**
 * A `ui` field under «Стан» in the sidebar: what the state means, what is still missing for publishing and a note when
 * there are no photos. Reads the form as it is typed, before saving.
 */
export const PropertyPublishCheck = ({ soldPageDays }: PropertyPublishCheckProps) => {
  const values = useFormFields(([fields]) => ({
    status: fields.status?.value,
    title: fields.title?.value,
    deal: fields.deal?.value,
    property_type: fields.property_type?.value,
    locality: fields.locality?.value,
    photos: fields.photos?.value,
  }));
  const missing = REQUIREMENTS.filter(({ field }) => !filled(values[field]));
  const hasPhotos = Array.isArray(values.photos) && values.photos.length > 0;
  const published = values.status === "published";

  return (
    <div className="dh-stack dh-publish-check">
      <p className="dh-muted dh-small">
        {published
          ? `Видно в каталозі. Якщо приховати, ще ${soldPageDays} днів за посиланням буде сторінка «Продано», потім вона зникне.`
          : "На сайті не видно. Щоб показати в каталозі, оберіть «Опубліковано» і збережіть."}
      </p>
      {missing.length > 0 && (
        <div className={published ? "dh-note dh-note--danger" : "dh-note"} role={published ? "alert" : undefined}>
          <CircleAlert size={18} aria-hidden="true" />
          <div className="dh-stack dh-stack--tight">
            <p>{published ? "Так не опублікується. Заповніть:" : "Щоб опублікувати, заповніть:"}</p>
            <ul className="dh-list">
              {missing.map(({ field, label }) => (
                <li key={field}>
                  <a href={`#field-${field}`} className="dh-link">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {!hasPhotos && (
        <p className="dh-note">
          <ImageOff size={18} aria-hidden="true" />
          <span>Без фото оголошення виглядає гірше. Опублікувати можна й без них.</span>
        </p>
      )}
    </div>
  );
};
