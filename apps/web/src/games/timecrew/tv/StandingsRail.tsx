import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import { memo } from 'react';
import { FixTokenMark } from '../board/art/Tokens';
import type { Box } from '../board/layout';
import type { BoardFrame } from '../board/useBoardMotion';
import { PawnToken } from '../Pawn';
import { colors, pawnStyle } from '../tokens';
import { railLayout } from './layout';
import { textFont } from './parts';

/**
 * Who leads: pawn, name, Fix Tokens and chronons, and in crew mode who is in each crew. Laid out
 * by `railLayout`, which keeps 20 rows readable. Numbers follow the board's motion, so a payout
 * lands in the rail as its float lands on the board.
 */
export const StandingsRail = memo(function StandingsRail({
  view,
  frame,
  box,
}: {
  view: TimecrewHostView;
  frame: BoardFrame;
  /** The rail's box, relative to its parent. */
  box: Box;
}) {
  const rail = railLayout(view.contestants.length, { x: 0, y: 0, w: box.w, h: box.h });
  const { font, rowH } = rail;
  const crews = view.mode === 'crews';
  const member = (id: string) => view.players.find((p) => p.id === id)?.name ?? '';
  return (
    <ol
      aria-label={theme.screens.standings}
      className="absolute"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, fontFamily: textFont }}
    >
      {view.contestants.map((c, i) => {
        const cell = rail.cells[i]!;
        const chronons = frame.scene.chronons[c.id] ?? c.chronons;
        const tokens = frame.scene.tokens[c.id] ?? c.tokens;
        return (
          <li
            key={c.id}
            className="absolute flex items-center gap-2 rounded-xl px-2"
            style={{
              left: cell.x,
              top: cell.y,
              width: cell.w,
              height: cell.h,
              fontSize: font,
              color: colors.paper,
              background: i % 2 === 0 ? 'rgba(23,63,74,.55)' : 'transparent',
            }}
          >
            <span className="shrink-0">
              <PawnToken style={pawnStyle(i)} size={rowH * 0.82} />
            </span>
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
              <span className="truncate font-semibold" style={{ fontStretch: '85%' }}>
                {c.name}
              </span>
              {crews && c.memberIds.length > 0 && (
                <span
                  className="truncate"
                  style={{ fontSize: font * 0.8, color: colors.paperDim, fontStretch: '80%' }}
                >
                  {c.memberIds.map(member).join(', ')}
                </span>
              )}
            </span>
            <span
              className="flex shrink-0 items-center gap-1 tabular-nums"
              aria-label={theme.screens.tokens(tokens)}
            >
              <svg width={font} height={font} viewBox="0 0 100 100" aria-hidden="true">
                <FixTokenMark />
              </svg>
              {tokens}
            </span>
            <span
              className="w-[2.6em] shrink-0 text-right tabular-nums"
              style={{ color: colors.brass }}
              aria-label={theme.screens.chronons(chronons)}
            >
              {chronons}
            </span>
          </li>
        );
      })}
    </ol>
  );
});
