"use client";

import { useHydrated } from "@/features/favorites/favorites-store";
import { DeleteAccountDialog } from "./delete-account-dialog";
import { DeleteAccountForm } from "./delete-account-form";

/**
 * The dialog needs JS. Both variants are in the server HTML and the root <noscript> style picks one (`nojs-*`), so the
 * button is there from the first paint and nothing jumps; after hydration the typed form is gone.
 */
export const DeleteAccount = () => {
  const hydrated = useHydrated();

  return (
    <>
      <div className="nojs-hide">
        <DeleteAccountDialog />
      </div>
      {!hydrated && (
        <div className="nojs-only hidden">
          <DeleteAccountForm />
        </div>
      )}
    </>
  );
};
