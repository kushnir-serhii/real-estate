"use client";

import { useFavorites } from "@/features/favorites/favorites-store";

/** Hidden `ids` field of the sign-in form: the browser's saved ids (comma-separated) so the callback can merge them. Empty without JS. */
export const SignInMergeField = () => <input type="hidden" name="ids" value={useFavorites().join(",")} />;
