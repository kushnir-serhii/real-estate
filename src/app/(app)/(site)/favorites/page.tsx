import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { FAVORITES_PAGE } from "@/constants/inner-pages";
import { FavoritesList } from "@/features/favorites/favorites-list";
import { FavoritesSignInPrompt } from "@/features/favorites/favorites-sign-in-prompt";
import { FavoritesSuggestions } from "@/features/favorites/favorites-suggestions";
import { isAccountsEnabled } from "@/lib/auth/accounts";

export const metadata: Metadata = {
  title: "Обране",
  robots: { index: false, follow: true },
  alternates: { canonical: "/favorites" },
};

const FavoritesPage = () => {
  const accounts = isAccountsEnabled();

  return (
    <div>
      <PageHeader
        eyebrow={FAVORITES_PAGE.eyebrow}
        title={FAVORITES_PAGE.title}
        lead={accounts ? FAVORITES_PAGE.leadAccounts : FAVORITES_PAGE.lead}
      />
      <div className="site-container pb-16 sm:pb-24">
        {accounts && <FavoritesSignInPrompt />}
        <FavoritesList suggestions={<FavoritesSuggestions />} />
      </div>
    </div>
  );
};

export default FavoritesPage;
