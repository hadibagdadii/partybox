/** Reorder math for Timeline Sort, kept apart from the gesture so it can be tested alone. */

/** `items` with the one at `from` moved to `to`. */
export function moveIndex<T>(items: readonly T[], from: number, to: number): T[] {
  const out = [...items];
  if (from < 0 || from >= out.length) return out;
  const [item] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(to, out.length)), 0, item as T);
  return out;
}

export interface RowBox {
  top: number;
  height: number;
}

/**
 * Where a row dragged to `y` (a page coordinate) lands: the first row whose middle is below `y`,
 * counting rows as they were laid out when the drag started.
 */
export function indexAt(y: number, rows: readonly RowBox[], from: number): number {
  let to = 0;
  rows.forEach((row, i) => {
    if (i !== from && y > row.top + row.height / 2) to += 1;
  });
  return to;
}
