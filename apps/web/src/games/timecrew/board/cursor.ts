import type { TimecrewEvent } from '@partybox/timecrew/client';

/**
 * Where the board has read the log up to. The engine trims the log when pawns move, keeping it from
 * the latest `roundStarted`, so the cursor counts from that marker instead of the log's start.
 */
export interface LogCursor {
  /** The round of the marker counted from; 0 before any. */
  round: number;
  /** Events read from the marker on (the marker included). */
  offset: number;
}

const markerIndex = (log: readonly TimecrewEvent[], round: number) =>
  log.findIndex((e) => e.type === 'roundStarted' && e.round === round);

function latest(log: readonly TimecrewEvent[]): LogCursor {
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i]!;
    if (e.type === 'roundStarted') return { round: e.round, offset: log.length - i };
  }
  return { round: 0, offset: log.length };
}

export const cursorAt = (log: readonly TimecrewEvent[]): LogCursor => latest(log);

/** New events since `cursor`, and the cursor after them. */
export function eventsSince(
  cursor: LogCursor,
  log: readonly TimecrewEvent[],
): { events: TimecrewEvent[]; cursor: LogCursor } {
  const next = latest(log);
  let from: number;
  if (cursor.round === 0) {
    from = log.length >= cursor.offset ? cursor.offset : 0;
  } else {
    const k = markerIndex(log, cursor.round);
    if (k >= 0) from = k + cursor.offset;
    else {
      // Our marker was trimmed: everything from the first later round is new. An earlier round
      // means a new game, where all of it is.
      const later = log.findIndex((e) => e.type === 'roundStarted' && e.round > cursor.round);
      from = later >= 0 ? later : 0;
    }
  }
  return { events: log.slice(Math.min(from, log.length)), cursor: next };
}
