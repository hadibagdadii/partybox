import { theme, type Phase, type TimecrewHostView } from '@partybox/timecrew/client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useMemo } from 'react';
import { Stage } from '../../components/Stage';
import type { HostScreenProps } from '../registry';
import { Board } from './board/Board';
import type { BoardLayout } from './board/layout';
import type { BoardStep } from './board/steps';
import { useBoardMotion, type BoardFrame, type BoardMotionOptions } from './board/useBoardMotion';
import { Gus, type GusMood } from './Gus';
import { useSecondsLeft } from './shared';
import { colors, ease, fonts } from './tokens';
import { AuditScreen } from './tv/AuditScreen';
import { gusHerald, useGusHerald, enableGus, type GusShown } from './tv/herald';
import { HideProvider } from './tv/hide';
import { railBox, RAIL_SHARE } from './tv/layout';
import { hideable, tvMission } from './tv/mission-view';
import { MissionStage } from './tv/MissionStage';
import { TimecrewSettings } from './tv/Settings';
import { useBoardSounds } from './tv/sound';
import { useSpotlightClock } from './tv/spotlight';
import { StandingsRail } from './tv/StandingsRail';
import { useHeraldState } from '../../lib/herald';

/** Phases the board tells. Missions, duels and the audit take over the stage. */
const BOARD_PHASES: readonly Phase[] = [
  'paradox',
  'roll',
  'boost',
  'forks',
  'resolve',
  'choices',
  'repair',
];
const MISSION_PHASES: readonly Phase[] = ['mission', 'duelWrite', 'duel'];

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

function CenterBand({
  view,
  frame,
  layout,
  code,
  gus,
}: {
  view: TimecrewHostView;
  frame: BoardFrame;
  layout: BoardLayout;
  code: string;
  gus?: GusShown;
}) {
  const { h, w } = layout.center;
  const left = w * (1 - RAIL_SHARE) - 24;
  const step = frame.playing?.step ?? null;
  // A board step drives GUS's face while it plays; otherwise his line's mood does.
  const mood = step ? moodFor(step, view.phase) : (gus?.mood ?? moodFor(null, view.phase));
  const secondsLeft = useSecondsLeft(view.timer.deadline);
  const rail = railBox(layout.center);
  return (
    <div className="relative h-full" style={{ fontFamily: fonts.text.join(',') }}>
      <div className="absolute flex h-full items-center gap-4 pl-4" style={{ width: left }}>
        <div className="shrink-0">
          <Gus mood={mood} size={h * 0.44} />
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-2">
          <p
            className="flex items-baseline gap-3"
            style={{ fontSize: 27, color: colors.paperDim, lineHeight: 1 }}
          >
            <span style={{ fontFamily: fonts.display.join(','), color: colors.mint }}>
              {theme.screens.round(view.round, view.rounds)}
            </span>
            <span style={{ letterSpacing: '0.15em' }}>{code}</span>
          </p>
          <p
            data-testid="caption"
            aria-live="polite"
            className="line-clamp-3 rounded-2xl px-3 py-2 [text-wrap:pretty]"
            style={{ fontSize: 27, background: colors.paper, color: colors.ink, lineHeight: 1.15 }}
          >
            {gus?.caption ?? view.herald}
          </p>
          <p
            className="flex flex-wrap items-baseline gap-x-3 tabular-nums"
            style={{ fontSize: 27, color: colors.paperDim, lineHeight: 1.1, fontStretch: '85%' }}
          >
            <span className="whitespace-nowrap">
              <b style={{ color: colors.brass }}>{view.tokenPrice}</b> {theme.currency.many}
            </span>
            <span className="truncate" style={{ color: colors.signal, fontWeight: 700 }}>
              {theme.eras[view.anomaly.era].name}
            </span>
            {secondsLeft !== null && (
              <span role="timer">{theme.screens.secondsLeft(secondsLeft)}</span>
            )}
          </p>
        </div>
      </div>
      <StandingsRail
        view={view}
        frame={frame}
        box={{ x: rail.x - layout.center.x, y: rail.y - layout.center.y, w: rail.w, h: rail.h }}
      />
    </div>
  );
}

/** The board on the TV, with GUS and the standings in the middle. Used by the gallery too. */
export function TimecrewBoardScreen({
  view,
  code,
  motion: motionOptions,
  gus,
}: {
  view: TimecrewHostView;
  code: string;
  motion?: BoardMotionOptions;
  gus?: GusShown;
}) {
  const frame = useBoardMotion(view, motionOptions);
  useBoardSounds(frame);
  const names = useMemo(
    () => new Map(view.contestants.map((c) => [c.id, c.name])),
    [view.contestants],
  );
  return (
    <Board
      frame={frame}
      names={names}
      center={(layout) => (
        <CenterBand view={view} frame={frame} layout={layout} code={code} gus={gus} />
      )}
    />
  );
}

/** Until the herald is enabled, a quiet button on the TV wakes GUS and the sounds. */
function EnableTap() {
  const { enabled } = useHeraldState();
  if (enabled) return null;
  return (
    <button
      type="button"
      onClick={enableGus}
      className="min-h-14 rounded-full px-6 text-[27px] font-semibold transition-transform duration-150 ease-out active:scale-[0.96] focus-visible:outline focus-visible:outline-4"
      style={{
        background: colors.mint,
        color: colors.ink,
        outlineColor: colors.glow,
        fontFamily: fonts.text.join(','),
      }}
    >
      {theme.tv.enable}
    </button>
  );
}

export function TimecrewTv(props: HostScreenProps) {
  const view = props.game as TimecrewHostView;
  const code = props.room.code;
  const reduce = useReducedMotion();
  useSpotlightClock();
  const gus = useGusHerald(view, code);
  const onMission = MISSION_PHASES.includes(view.phase);
  const onBoard = BOARD_PHASES.includes(view.phase);
  const info = tvMission(view);
  const canHide = !!info && hideable(info.shown);
  const screen = onMission ? 'mission' : onBoard ? 'board' : 'audit';
  return (
    <Stage className="" outerClassName="bg-black">
      <main
        className="relative h-full w-full overflow-hidden"
        style={{ background: colors.consoleDeep }}
      >
        <HideProvider hideAnswer={props.hideAnswer} active={canHide}>
          {/* The board stays mounted so its motion and standings keep up during missions. */}
          <div className="absolute inset-0" style={{ visibility: onBoard ? 'visible' : 'hidden' }}>
            <TimecrewBoardScreen view={view} code={code} gus={gus} />
          </div>
          <AnimatePresence initial={false}>
            {screen !== 'board' && (
              <motion.div
                key={screen}
                className="absolute inset-0"
                initial={reduce ? false : { scale: 1.04, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                exit={reduce ? undefined : { scale: 0.98, opacity: 0.4 }}
                transition={{ duration: 0.45, ease: ease.outQuint }}
                style={{ background: colors.consoleDeep }}
              >
                {screen === 'mission' ? (
                  <MissionStage view={view} room={code} gus={gus} />
                ) : (
                  <AuditStage view={view} room={code} gus={gus} />
                )}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="absolute right-6 top-5 z-[150] flex items-center gap-4">
            <EnableTap />
            <TimecrewSettings
              newRoom={props.newRoom}
              endGame={props.endGame}
              skipStage={props.skipStage}
              canSkip={onMission}
              canHide={canHide}
            />
          </div>
          {props.hostError && (
            <button
              type="button"
              role="alert"
              onClick={props.clearHostError}
              className="absolute bottom-32 left-1/2 z-[150] -translate-x-1/2 rounded-2xl px-6 py-3 text-[28px]"
              style={{
                background: colors.signal,
                color: colors.ink,
                fontFamily: fonts.text.join(','),
              }}
            >
              {theme.tv.error}: {props.hostError}
            </button>
          )}
        </HideProvider>
      </main>
    </Stage>
  );
}

function AuditStage({ view, room, gus }: { view: TimecrewHostView; room: string; gus: GusShown }) {
  return (
    <>
      <AuditScreen view={view} room={room} gus={gusHerald(room)} />
      <AuditGus view={view} gus={gus} />
    </>
  );
}

function AuditGus({ view, gus }: { view: TimecrewHostView; gus: GusShown }) {
  return (
    <div className="absolute bottom-3 left-8 right-8 flex items-center gap-5">
      <Gus mood={gus.mood ?? 'proud'} size={92} />
      <p
        data-testid="caption"
        aria-live="polite"
        className="flex-1 rounded-2xl px-6 py-3"
        style={{
          fontFamily: fonts.text.join(','),
          fontSize: 30,
          background: colors.paper,
          color: colors.ink,
        }}
      >
        {gus.caption ?? view.herald}
      </p>
    </div>
  );
}
