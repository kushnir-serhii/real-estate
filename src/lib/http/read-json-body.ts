/**
 * Reads a JSON request body of at most `maxBytes`. Public endpoints use it instead of `request.json()`, so an oversized
 * body is dropped while it arrives (also without `Content-Length`) and never fills the Worker's memory.
 */
export type JsonBodyResult = { ok: true; json: unknown } | { ok: false; status: 400 | 413 };

export const readJsonBody = async (request: Request, maxBytes: number): Promise<JsonBodyResult> => {
  if (Number(request.headers.get("content-length") ?? "0") > maxBytes) return { ok: false, status: 413 };
  if (request.body === null) return { ok: false, status: 400 };

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { ok: true, json: JSON.parse(text + decoder.decode()) };
  } catch {
    return { ok: false, status: 400 };
  }
};
