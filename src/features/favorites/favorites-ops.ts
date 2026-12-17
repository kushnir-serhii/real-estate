/**
 * Pure list operations of the favourites store (no DOM, no network), so the optimistic updates, replays and reverts can be
 * tested on their own. Lists are saved ids, newest first, at most `max`.
 */
export type FavoriteOp = { kind: "add" | "remove"; id: string };

export const FAVORITES_LIMIT = 100;

/** `add`: the id becomes the newest (past the cap the oldest drops); `remove`: it is filtered out. */
export const applyOp = (ids: readonly string[], op: FavoriteOp, max: number = FAVORITES_LIMIT): string[] =>
  op.kind === "add" ? [op.id, ...ids.filter((id) => id !== op.id)].slice(0, max) : ids.filter((id) => id !== op.id);

/** The server's list with the operations it hasn't seen yet applied on top, oldest first. */
export const replayOps = (ids: readonly string[], ops: readonly FavoriteOp[], max: number = FAVORITES_LIMIT): string[] =>
  ops.reduce<string[]>((list, op) => applyOp(list, op, max), [...ids]);

/**
 * Undoes one failed toggle and nothing else: a failed `add` takes the id out again; a failed `remove` puts it back
 * where it was (`index` at toggle time, clamped), unless something already put it back.
 */
export const revertOp = (ids: readonly string[], op: FavoriteOp, index: number, max: number = FAVORITES_LIMIT): string[] => {
  if (op.kind === "add") return ids.filter((id) => id !== op.id);
  if (ids.includes(op.id)) return [...ids];
  const at = Math.min(Math.max(index, 0), ids.length);
  return [...ids.slice(0, at), op.id, ...ids.slice(at)].slice(0, max);
};
