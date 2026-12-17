import { ACCOUNT_PAGE } from "@/constants/inner-pages";
import { objectsCount } from "@/features/favorites/favorites-label";
import { listUserFavorites } from "@/lib/db/user-favorites";

const loadCount = async (userId: string): Promise<number | null> => {
  try {
    // `null` (demo only): this process has no record of the list yet.
    return (await listUserFavorites(userId))?.length ?? null;
  } catch {
    return null;
  }
};

/** How many properties the account has saved. Unknown or failed: nothing is shown, the link next to it still works. */
export const AccountFavoritesCount = async ({ userId }: { userId: string }) => {
  const count = await loadCount(userId);
  if (count === null) return null;
  return (
    <p className="font-medium tabular-nums">{count > 0 ? objectsCount(count) : ACCOUNT_PAGE.favoritesEmpty}</p>
  );
};
