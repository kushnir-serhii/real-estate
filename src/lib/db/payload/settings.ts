import "server-only";
import type { SettingsDriver } from "../driver-types";
import { exchangeRatesSchema } from "../settings";
import { getCms } from "./client";

/** The settings global has no public read: server only, as the service role did. */
const fetchSettingsDoc = async () => (await getCms()).findGlobal({ slug: "settings", depth: 0, overrideAccess: true });

export const payloadSettingsDriver: SettingsDriver = {
  fetchSettings: async () => {
    const doc = await fetchSettingsDoc();
    return {
      properties_source: doc.properties_source,
      last_sync_at: doc.last_sync_at ?? null,
      sync_cursor: doc.sync_cursor ?? null,
      updated_at: doc.updatedAt ?? new Date(0).toISOString(),
      exchange_rates: exchangeRatesSchema.parse(doc.exchange_rates),
    };
  },
  fetchExchangeRates: async () => exchangeRatesSchema.parse((await fetchSettingsDoc()).exchange_rates),
};
