import { ACCOUNT_HINT_COOKIE, ACCOUNT_HINT_MERGE_VALUE, ACCOUNT_HINT_VALUE } from "./account-hint";

/**
 * Runs before first paint: marks <html data-account> when the signed-in hint is there. Public pages are static, so
 * their HTML is the signed-out one; CSS uses the mark to hide signed-out-only blocks until the page hydrates (the
 * favourites store decides after that). Same rule as `readAccountHint`.
 */
export const ACCOUNT_INIT_SCRIPT = `try{if(/(?:^|; )${ACCOUNT_HINT_COOKIE}=(?:${ACCOUNT_HINT_VALUE}|${ACCOUNT_HINT_MERGE_VALUE})(?:;|$)/.test(document.cookie))document.documentElement.dataset.account=""}catch(e){}`;
