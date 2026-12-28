// Relative imports only: the Payload CLI loads this file too.
import type { GlobalAfterChangeHook } from "payload";

import { derivePrice } from "../../lib/db/property-derive";
import { CACHE_TAGS } from "../../lib/db/cache-tags";
import { expireUnlessSkipped, SKIP_REVALIDATE } from "./revalidate";

/** New exchange rates recompute `price_usd` of every priced property, both sources (spec 008). */
export const recomputeUsdPrices: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const rates = doc.exchange_rates;
  const before = previousDoc?.exchange_rates;
  // The seed writes rates its own prices already match.
  if (req.context[SKIP_REVALIDATE] || (before?.UAH === rates.UAH && before?.EUR === rates.EUR)) return doc;

  const { docs } = await req.payload.find({
    collection: "properties",
    where: { price_amount: { exists: true } },
    select: { price_amount: true, currency: true, area_total: true, price_usd: true },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  });
  let changed = 0;
  for (const property of docs) {
    const { price_usd } = derivePrice(
      { price_amount: property.price_amount ?? null, currency: property.currency ?? null, area_total: property.area_total ?? null },
      rates,
    );
    if (price_usd === null || price_usd === property.price_usd) continue;
    await req.payload.db.updateOne({ collection: "properties", id: property.id, data: { price_usd }, req });
    changed += 1;
  }
  if (changed > 0) await expireUnlessSkipped(req.context, [CACHE_TAGS.properties]);
  return doc;
};
