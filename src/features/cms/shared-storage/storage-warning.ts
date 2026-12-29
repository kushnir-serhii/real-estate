import { pluralUk } from "@/lib/format/count-objects";

/**
 * The warning before a staff step that deletes photo files in the development environment, where the stable Vercel
 * site and every preview share one R2 bucket (`APP_ENV=development`, spec 022). Pure: the dialog and the guards
 * decide with these.
 */

export const STORAGE_WARNING = {
  title: "Видалити фото зі спільного сховища?",
  body: "Це середовище розробки. Фото зберігаються в одному сховищі для основного сайту на Vercel і всіх тестових версій. Після видалення фото зникне всюди, відновити його не можна.",
  cancel: "Скасувати",
  confirm: "Видалити",
} as const;

/** What a dialog adds under the fixed text: what goes and when. */
export type StorageWarning = { detail: string | null };

const NUMBER = new Intl.NumberFormat("uk-UA");
const n = (count: number) => NUMBER.format(count);

/** Which owner deletes its files with it (`beforeDelete` of `properties` and `posts`). */
export type MediaOwner = "property" | "post";

/** The upload collections whose documents are the files. */
export const MEDIA_COLLECTIONS = ["property-photos", "post-covers", "agent-photos"] as const;
export type MediaCollection = (typeof MEDIA_COLLECTIONS)[number];

/** The collection of the files an owner deletes and the field that links them back. */
export const OWNED_MEDIA = {
  property: { collection: "property-photos", field: "property" },
  post: { collection: "post-covers", field: "post" },
} as const satisfies Record<MediaOwner, { collection: MediaCollection; field: string }>;

export const warnings = {
  /** «Прибрати» in the property's photo grid: the file goes on save. */
  photoRemoved: (): StorageWarning => ({ detail: "Фото видалиться, коли ви збережете об’єкт." }),
  /** The post's cover taken off (to clear it or to pick another). */
  coverRemoved: (): StorageWarning => ({ detail: "Обкладинка видалиться, коли ви збережете статтю." }),
  /** A new file in place of the stored one, in a photo document. */
  fileReplaced: (): StorageWarning => ({ detail: "Старий файл видалиться, коли ви збережете зміни." }),
  /** Photo documents deleted, one or several. */
  mediaDeleted: (count: number): StorageWarning => ({ detail: count > 1 ? `Буде видалено ${n(count)} фото.` : null }),
  /** Properties or posts deleted with their files; `files` = null when the number isn't known. */
  ownersDeleted: (owner: MediaOwner, owners: number, files: number | null): StorageWarning => {
    const with_ =
      owner === "property"
        ? owners === 1
          ? "Разом з об’єктом"
          : `Разом з ${n(owners)} ${pluralUk(owners, { one: "об’єктом", few: "об’єктами", many: "об’єктами" })}`
        : owners === 1
          ? "Разом зі статтею"
          : `Разом з ${n(owners)} ${pluralUk(owners, { one: "статтею", few: "статтями", many: "статтями" })}`;
    if (files === null) {
      const all =
        owner === "property" ? (owners === 1 ? "всі його фото" : "всі їхні фото") : owners === 1 ? "її обкладинку" : "їхні обкладинки";
      return { detail: `${with_} буде видалено ${all}.` };
    }
    const what =
      owner === "property"
        ? `${n(files)} фото`
        : files === 1 && owners === 1
          ? "обкладинку"
          : `${n(files)} ${pluralUk(files, { one: "обкладинку", few: "обкладинки", many: "обкладинок" })}`;
    return { detail: `${with_} буде видалено ${what}.` };
  },
};

/** An owner delete asks only when files go with it (unknown = ask). */
export const ownerDeleteNeedsWarning = (files: number | null): boolean => files === null || files > 0;

/** A file goes on save only if it was stored on the owner before (a photo added in this session isn't deleted). */
export const removalNeedsWarning = (savedIds: readonly string[], removedId: string | null): boolean =>
  removedId !== null && savedIds.includes(removedId);
