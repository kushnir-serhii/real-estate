import "server-only";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { getCacheScope } from "@/lib/data-driver";
import { CACHE_TAGS } from "./cache-tags";
import type { SettingsDriver } from "./driver-types";
import type { PropertySource } from "./rows";

/** Units of each currency per 1 USD. */
export const exchangeRatesSchema = z.object({
  UAH: z.number().positive(),
  EUR: z.number().positive(),
});
export type ExchangeRates = z.infer<typeof exchangeRatesSchema>;

export type Settings = {
  properties_source: PropertySource;
  last_sync_at: string | null;
  sync_cursor: string | null;
  updated_at: string;
  exchange_rates: ExchangeRates;
};

/** Rates used when the data can't be read, so public pages still render (matches the DB default). */
export const DEFAULT_EXCHANGE_RATES: ExchangeRates = { UAH: 41.5, EUR: 0.92 };

const loadDriver = async (): Promise<SettingsDriver> =>
  (await import("./payload/settings")).payloadSettingsDriver;

/** The settings of the site (not cached: the sync reads them fresh). */
export const getSettings = async (): Promise<Settings> => (await loadDriver()).fetchSettings();

const getCachedExchangeRates = (): Promise<ExchangeRates> =>
  unstable_cache(
    async () => (await loadDriver()).fetchExchangeRates(),
    ["exchange-rates", getCacheScope()],
    { tags: [CACHE_TAGS.settings] },
  )();

/**
 * Exchange rates for public pages (catalog price filter). Read on the server because
 * the settings have no public read; only the rates leave this function. Cached under the `settings` tag.
 * Never throws: falls back to the default rates with a warning.
 */
export const getExchangeRates = async (): Promise<ExchangeRates> => {
  try {
    return await getCachedExchangeRates();
  } catch (error) {
    console.warn(
      "getExchangeRates: using default rates.",
      error instanceof Error ? error.message : error,
    );
    return DEFAULT_EXCHANGE_RATES;
  }
};
