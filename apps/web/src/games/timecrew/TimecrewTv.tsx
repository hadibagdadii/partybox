import { theme, type Phase, type TimecrewHostView } from '@partybox/timecrew/client';
import { memo, useMemo } from 'react';
import type { HostScreenProps } from '../registry';
import { Board } from './board/Board';
import { FixTokenMark } from './board/art/Tokens';
import type { BoardLayout } from './board/layout';
import type { BoardStep } from './board/steps';
import { useBoardMotion, type BoardFrame, type BoardMotionOptions } from './board/useBoardMotion';
import { Gus, type GusMood } from './Gus';
import { PawnToken } from './Pawn';
import { Countdown } from './shared';
import { TimecrewDebugHost } from './TimecrewDebugHost';
import { colors, fonts, pawnStyle } from './tokens';

/** Phases the board itself tells; the others show their plain screen over it until T5. */
const BOARD_PHASES: readonly Phase[] = [
  'paradox',
  'roll',
  'boost',
  'forks',
  'resolve',
  'choices',
  'repair',
];

/** GUS reacts to what is on screen, and is bored the rest of the time. */
export function moodFor(step: BoardStep | null, phase: Phase): GusMood {
  if (phase === 'over' || phase === 'audit') return 'proud';
  if (!step) return 'bored';
  if (step.kind === 'glitch' || step.kind === 'warp') return 'panicked';
  if (step.kind === 'token') return 'proud';
  const losses = step.floats.filter((f) => f.delta < 0).length;
  if (losses > 0 && losses >= step.floats.length / 2) return 'smug';
  if (step.kind === 'item') return 'smug';
  return 'bored';
}

const Standings = memo(function Standings({
  view,
  frame,
  height,
}: {
  view: TimecrewHostView;
  frame: BoardFrame;
  height: number;
}) {
  const n = view.contestants.length;
  const rows = Math.max(1, Math.min(n, 5));
  const cols = Math.ceil(n / rows);
  const rowH = Math.min(height / rows, height * 0.3);
  const font = Math.max(12, rowH * 0.42);
  return (
    <ol
      aria-label={theme.screens.standings}
      className="grid h-full content-center gap-x-4"
      style={{
        gridTemplateRows: `repeat(${rows}, ${rowH}px)`,
        gridAutoFlow: 'column',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      }}
    >
      {view.contestants.map((c, i) => (
        <li
          key={c.id}
          className="flex min-w-0 items-center gap-2"
          style={{ fontSize: font, color: colors.paper }}
        >
          <span className="shrink-0">
            <PawnToken style={pawnStyle(i)} size={rowH * 0.78} />
          </span>
          <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
          <span
            className="tabular-nums"
            style={{ color: colors.brass }}
            aria-label={theme.screens.chronons(frame.scene.chronons[c.id] ?? c.chronons)}
          >
            {frame.scene.chronons[c.id] ?? c.chronons}
          </span>
          <span
            className="flex items-center gap-0.5 tabular-nums"
            aria-label={theme.screens.tokens(frame.scene.tokens[c.id] ?? c.tokens)}
          >
            <svg width={font} height={font} viewBox="0 0 100 100" aria-hidden="true">
              <FixTokenMark />
            </svg>
            {frame.scene.tokens[c.id] ?? c.tokens}
          </span>
        </li>
      ))}
    </ol>
  );
});

function CenterBand({
  view,
  frame,
  layout,
  code,
}: {
  view: TimecrewHostView;
  frame: BoardFrame;
  layout: BoardLayout;
  code: string;
}) {
  const { h, w } = layout.center;
  const gus = h * 0.86;
  const title = Math.max(14, h * 0.1);
  const body = Math.max(14, h * 0.085);
  return (
    <div
      className="flex h-full items-center gap-[2%] px-[1.5%]"
      style={{ fontFamily: fonts.text.join(',') }}
    >
      <div className="shrink-0">
        <Gus mood={moodFor(frame.playing?.step ?? null, view.phase)} size={gus} />
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-2" style={{ width: w * 0.3 }}>
        <p
          style={{
            fontFamily: fonts.display.join(','),
            fontSize: title,
            color: colors.mint,
            lineHeight: 1,
          }}
        >
          {theme.screens.round(view.round, view.rounds)}
        </p>
        <p
          className="rounded-2xl px-4 py-2 [text-wrap:pretty]"
          style={{ fontSize: body, background: colors.paper, color: colors.ink, lineHeight: 1.25 }}
        >
          {view.herald}
        </p>
        <p
          className="flex flex-wrap gap-x-4 tabular-nums"
          style={{ fontSize: body * 0.8, color: colors.paperDim }}
        >
          <span>
            {theme.screens.price}: <b style={{ color: colors.brass }}>{view.tokenPrice}</b>
          </span>
          <span>
            {theme.screens.anomaly}:{' '}
            <b style={{ color: colors.signal }}>{theme.eras[view.anomaly.era].name}</b>
          </span>
          <Countdown deadline={view.timer.deadline} />
          <span style={{ letterSpacing: '0.2em' }}>{code}</span>
        </p>
      </div>
      <div className="h-full min-w-0 flex-1 py-[1%]">
        <Standings view={view} frame={frame} height={h * 0.92} />
      </div>
    </div>
  );
}

/** The board on the TV, with GUS and the standings in the middle. Used by the gallery too. */
export function TimecrewBoardScreen({
  view,
  code,
  motion,
}: {
  view: TimecrewHostView;
  code: string;
  motion?: BoardMotionOptions;
}) {
  const frame = useBoardMotion(view, motion);
  const names = useMemo(
    () => new Map(view.contestants.map((c) => [c.id, c.name])),
    [view.contestants],
  );
  return (
    <Board
      frame={frame}
      names={names}
      center={(layout) => <CenterBand view={view} frame={frame} layout={layout} code={code} />}
    />
  );
}

export function TimecrewTv(props: HostScreenProps) {
  const view = props.game as TimecrewHostView;
  const onBoard = BOARD_PHASES.includes(view.phase);
  return (
    <main
      className="relative h-dvh w-full overflow-hidden"
      style={{ background: colors.consoleDeep }}
    >
      <TimecrewBoardScreen view={view} code={props.room.code} />
      {!onBoard && (
        <div
          className="absolute inset-[4%] overflow-y-auto rounded-3xl p-10 text-white"
          style={{ background: 'rgba(7,27,33,.94)' }}
        >
          <TimecrewDebugHost {...props} />
        </div>
      )}
    </main>
  );
}
