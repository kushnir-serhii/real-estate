/**
 * The photo list with the item at `from` moved to `to` (both clamped into the list). The same array back when nothing
 * moves, so callers can skip a no-op.
 */
export const movePhoto = <T>(items: readonly T[], from: number, to: number): readonly T[] => {
  const last = items.length - 1;
  if (from < 0 || from > last) return items;
  const target = Math.min(Math.max(to, 0), last);
  if (target === from) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(target, 0, item);
  return next;
};
