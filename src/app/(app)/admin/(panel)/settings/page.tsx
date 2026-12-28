import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ExchangeRatesForm } from "@/features/admin/settings/exchange-rates-form";
import { PropertiesSourceSection } from "@/features/admin/settings/properties-source-section";
import { SettingsSection } from "@/features/admin/settings/settings-section";
import { requireAdmin } from "@/lib/auth/admin-session";
import { getSourceSwitchSummary } from "@/lib/db/admin-properties";
import { getSettings } from "@/lib/db/settings";

export const metadata: Metadata = { title: "Налаштування" };

const AdminSettingsPage = async () => {
  // Not only in the layout: a layout does not stop its page from rendering.
  if (!(await requireAdmin()).ok) notFound();
  const [summary, settings] = await Promise.all([getSourceSwitchSummary(), getSettings()]);
  const rates = settings.exchange_rates;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Налаштування</h1>
      <PropertiesSourceSection summary={summary} />
      <SettingsSection id="rates" title="Курси валют">
        <ExchangeRatesForm rates={rates} />
      </SettingsSection>
    </div>
  );
};

export default AdminSettingsPage;
