/** A data function the `payload` driver doesn't have yet. It fails loudly: never a silent fallback to another driver. */
export const notImplementedError = (what: string, slice: number): Error =>
  new Error(`DATA_DRIVER=payload: ${what} is not implemented yet (spec 022, slice ${slice}).`);

export const notImplementedOnPayload = (what: string, slice: number): Promise<never> =>
  Promise.reject(notImplementedError(what, slice));
