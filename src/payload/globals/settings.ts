import type { GlobalConfig } from "payload";

import { adminOnly } from "../access";
import { sourceSummaryEndpoint } from "../endpoints/source-summary";
import { recomputeUsdPrices } from "../hooks/recompute-prices";
import { selectOptions } from "../fields";
import { revalidateSettings } from "../hooks/revalidate";

const SOURCE_OF_TRUTH_LABELS = { plektan: "Plektan", admin: "Цей сайт" } as const;

const rate = (name: "UAH" | "EUR", label: string, defaultValue: number) =>
  ({ name, type: "number", label, required: true, defaultValue, min: 0.000001 }) as const;

/** The single settings row. No public read: server code reads it with `overrideAccess`. */
export const Settings: GlobalConfig = {
  slug: "settings",
  label: "Налаштування",
  admin: { group: "Сайт", hidden: ({ user }) => user?.collection !== "users" || user.role !== "admin" },
  access: { read: adminOnly, update: adminOnly },
  hooks: { afterChange: [recomputeUsdPrices, revalidateSettings] },
  endpoints: [{ path: "/source-summary", method: "get", handler: sourceSummaryEndpoint }],
  fields: [
    {
      name: "properties_source",
      type: "select",
      label: "Де ведуться об’єкти",
      required: true,
      defaultValue: "plektan",
      options: selectOptions(SOURCE_OF_TRUTH_LABELS),
      admin: { components: { Field: "/features/cms/settings/source-of-truth-field#SourceOfTruthField" } },
    },
    {
      name: "exchange_rates",
      type: "group",
      label: "Курси: скільки коштує 1 долар",
      admin: {
        description:
          "З них сайт рахує ціни в доларах для фільтра й сортування. Після збереження ціни всіх об’єктів перерахуються.",
      },
      fields: [rate("UAH", "Гривень", 41.5), rate("EUR", "Євро", 0.92)],
    },
    {
      name: "last_sync_at",
      type: "date",
      label: "Останнє оновлення з Plektan",
      admin: { readOnly: true, position: "sidebar", date: { pickerAppearance: "dayAndTime", displayFormat: "dd.MM.yyyy, HH:mm" } },
    },
    {
      name: "sync_cursor",
      type: "text",
      label: "Позначка синхронізації",
      admin: { readOnly: true, position: "sidebar", description: "Службове: звідки синхронізація продовжить наступного разу." },
    },
  ],
};
