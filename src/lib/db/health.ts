import "server-only";

const TIMEOUT_MS = 5000;

/** `SELECT 1` through the CMS, never cached. False when the database doesn't answer in time. */
export const isDatabaseUp = async (): Promise<boolean> => {
  let timer: NodeJS.Timeout | undefined;
  try {
    const { pingPayloadDatabase } = await import("./payload/health");
    await Promise.race([
      pingPayloadDatabase(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch {
    console.error("[health] the database did not answer");
    return false;
  } finally {
    clearTimeout(timer);
  }
};
