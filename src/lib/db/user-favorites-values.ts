/** Same as `MAX_FAVORITES` in the browser store (a test keeps them equal); the `favorites` trigger enforces it too. */
export const USER_FAVORITES_MAX = 100;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

/**
 * The browser ids a merge has to add: valid, unique, not already in the account, in the browser's order (newest
 * first), at most `USER_FAVORITES_MAX`. Properties that don't exist are skipped later, by the driver.
 */
export const newBrowserIds = (accountIds: readonly string[], browserIds: readonly string[]): string[] => {
  const known = new Set(accountIds);
  const fresh: string[] = [];
  for (const id of browserIds) {
    if (isUuid(id) && !known.has(id)) {
      known.add(id);
      fresh.push(id);
    }
    if (fresh.length >= USER_FAVORITES_MAX) break;
  }
  return fresh;
};
