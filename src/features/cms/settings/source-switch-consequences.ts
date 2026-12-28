import { countObjects, pluralUk } from "@/lib/format/count-objects";

export type PropertiesMode = "plektan" | "admin";

/** `GET /api/cms/globals/settings/source-summary`. */
export type SourceSummary = {
  mode: PropertiesMode;
  lastSyncAt: string | null;
  plektan: { total: number; published: number };
  admin: { total: number; published: number };
};

const NUMBER = new Intl.NumberFormat("uk-UA");

const plektanBecomeEditable = (n: number): string =>
  n === 0
    ? "Об’єктів з Plektan у базі поки немає; усі майбутні можна буде редагувати тут"
    : `${countObjects(n)} з Plektan ${pluralUk(n, {
        one: "стане редагованим",
        few: "стануть редагованими",
        many: "стануть редагованими",
      })} тут`;

const ownStay = (n: number): string =>
  n === 0
    ? "Об’єктів, створених на сайті, поки немає"
    : `${NUMBER.format(n)} ${pluralUk(n, {
        one: "ваш об’єкт лишиться",
        few: "ваші об’єкти лишаться",
        many: "ваших об’єктів лишаться",
      })} на сайті; ${n === 1 ? "його" : "їх"} можна буде лише сховати чи опублікувати і змінити тексти для пошуку`;

/** What happens after switching to `target`, with the real counts (or without them when unknown), in plain Ukrainian. */
export const sourceSwitchConsequences = (target: PropertiesMode, summary: SourceSummary | null): string[] => {
  switch (target) {
    case "admin":
      return [
        summary ? plektanBecomeEditable(summary.plektan.total) : "Об’єкти з Plektan стануть редагованими тут",
        "Синхронізація з Plektan зупиниться: нові й змінені в Plektan об’єкти більше не з’являться на сайті",
        "Створювати нові об’єкти можна буде тут, в адмінці",
      ];
    case "plektan":
      return [
        "Зміни, які ви зробили в об’єктах з Plektan, перезапишуться при наступній синхронізації, а ваші фото до них видаляться",
        summary
          ? ownStay(summary.admin.total)
          : "Об’єкти, створені на сайті, лишаться; їх можна буде лише сховати чи опублікувати",
        "Створення нових об’єктів в адмінці вимкнеться",
      ];
    default: {
      const unreachable: never = target;
      return unreachable;
    }
  }
};
