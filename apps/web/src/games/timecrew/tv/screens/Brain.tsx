/**
 * Brain mission reveals. The solution only reaches the TV with the reveal, so nothing here can
 * show it early: the timeline slides into its true order, guesses are plotted against the real
 * number, Real or Remix answers are stamped one by one, and the anachronism is circled.
 */
import {
  theme,
  type BrainRevealPublicView,
  type TimecrewHostView,
} from '@partybox/timecrew/client';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { colors, ease } from '../../tokens';
import { useBeats } from '../beats';
import { BODY } from '../layout';
import { answerStyle, displayFont, paperStyle, PawnChip, textFont } from '../parts';
import { tvSounds } from '../sound';
import { useHadTurn, useLoudEffect } from '../spotlight';

const body = {
  position: 'absolute' as const,
  left: BODY.x,
  top: BODY.y,
  width: BODY.w,
  height: BODY.h,
};

const Title = ({ children }: { children: string }) => (
  <p style={{ fontFamily: displayFont, fontSize: 40, color: colors.mint }}>{children}</p>
);

/** Who scored what, best first: pawns and points, no answers. */
function Scores({ view, mission }: { view: TimecrewHostView; mission: BrainRevealPublicView }) {
  const sorted = [...mission.results].sort((a, b) => b.points - a.points).slice(0, 10);
  return (
    <ol
      className="flex flex-wrap justify-center gap-x-6 gap-y-2"
      style={{ fontFamily: textFont, fontSize: 28, color: colors.paper }}
    >
      {sorted.map((r) => (
        <li key={r.entrantId} className="flex items-center gap-2 tabular-nums">
          <PawnChip view={view} id={r.entrantId} size={32} />
          {theme.tv.points(r.points)}
        </li>
      ))}
    </ol>
  );
}

function TimelineReveal({ mission, beat }: { mission: BrainRevealPublicView; beat: number }) {
  if (!('tiles' in mission.puzzle) || !('order' in mission.solution)) return null;
  const { tiles } = mission.puzzle;
  const { order, when } = mission.solution;
  const shown = beat >= 1 ? order : tiles.map((t) => t.id);
  const label = (id: string) => tiles.find((t) => t.id === id)?.label ?? '';
  return (
    <LayoutGroup>
      <Title>{theme.tv.correctOrder}</Title>
      <ol className="flex w-full justify-center gap-5">
        {shown.map((id) => (
          <motion.li
            layout
            key={id}
            transition={{ duration: 0.7, ease: ease.inOutCubic }}
            className="flex w-[400px] flex-col gap-3 p-6"
            style={{ ...paperStyle(), color: colors.ink }}
          >
            <span style={answerStyle(34)}>{label(id)}</span>
            {beat >= 1 && (
              <span
                data-truth=""
                style={{ fontFamily: displayFont, fontSize: 30, color: colors.signalDeep }}
              >
                {when[id]}
              </span>
            )}
          </motion.li>
        ))}
      </ol>
    </LayoutGroup>
  );
}

/** A number line from the lowest guess to the highest, with the true value on it. */
function EstimateReveal({
  view,
  mission,
  beat,
}: {
  view: TimecrewHostView;
  mission: BrainRevealPublicView;
  beat: number;
}) {
  const reduce = useReducedMotion();
  if (!('value' in mission.solution)) return null;
  const truth = mission.solution.value;
  const unit = 'unit' in mission.puzzle ? mission.puzzle.unit : '';
  const guesses = mission.results.flatMap((r) =>
    typeof r.values[0] === 'number' ? [{ id: r.entrantId, value: r.values[0] }] : [],
  );
  const values = [truth, ...guesses.map((g) => g.value)];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const W = 1600;
  const x = (v: number) => ((v - lo) / span) * W;
  // Pawns closer than a pawn's width stack upward instead of hiding each other: each takes the
  // lowest level with no pawn within reach.
  const placed: { x: number; level: number }[] = [];
  const levelOf = (px: number): number => {
    let level = 0;
    while (placed.some((p) => p.level === level && Math.abs(p.x - px) < 38)) level += 1;
    placed.push({ x: px, level });
    return level;
  };
  return (
    <div className="flex flex-col items-center gap-6">
      <Title>{theme.tv.trueValue}</Title>
      <div className="relative" style={{ width: W, height: 420 }}>
        <div
          className="absolute left-0 right-0"
          style={{ top: 330, height: 6, background: colors.mint, borderRadius: 3 }}
        />
        {guesses.map((g, i) => {
          const level = levelOf(x(g.value));
          return (
            <motion.div
              key={g.id}
              className="absolute"
              initial={reduce ? false : { y: -260, scale: 0.7 }}
              animate={{ y: 0, scale: 1 }}
              transition={{ delay: i * 0.06, duration: 0.5, ease: ease.outQuint }}
              style={{ left: x(g.value) - 18, top: 290 - level * 38 }}
            >
              <PawnChip view={view} id={g.id} size={36} />
            </motion.div>
          );
        })}
        {beat >= 1 && (
          <motion.div
            data-truth=""
            className="absolute flex flex-col items-center"
            initial={reduce ? false : { scaleY: 0.2 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.4, ease: ease.outQuint }}
            onAnimationStart={() => tvSounds.play('thud')}
            style={{ left: x(truth) - 150, top: 0, width: 300, transformOrigin: 'bottom' }}
          >
            <span
              className="rounded-xl px-4 py-1 tabular-nums"
              style={{
                ...paperStyle(colors.signal),
                fontFamily: displayFont,
                fontSize: 40,
                color: colors.ink,
              }}
            >
              {truth.toLocaleString()}
            </span>
            <span style={{ fontFamily: textFont, fontSize: 28, color: colors.paper }}>{unit}</span>
            <span style={{ width: 6, height: 250, background: colors.signal }} />
          </motion.div>
        )}
      </div>
    </div>
  );
}

function RealOrRemixReveal({ mission, beat }: { mission: BrainRevealPublicView; beat: number }) {
  const reduce = useReducedMotion();
  if (!('statements' in mission.puzzle) || !('picks' in mission.solution)) return null;
  const { statements } = mission.puzzle;
  const { picks } = mission.solution;
  return (
    <ol className="flex w-[1500px] flex-col gap-3">
      {statements.map((s, i) => {
        const real = picks[i] === 0;
        const stamped = beat >= i + 1;
        return (
          <li
            key={s}
            className="relative flex items-center gap-6 px-6 py-3"
            style={{ ...paperStyle(), color: colors.ink }}
          >
            <span className="flex-1" style={answerStyle(32)}>
              {s}
            </span>
            <span className="w-[200px] shrink-0">
              {stamped && (
                <motion.span
                  data-stamp=""
                  className="inline-block rounded-xl px-3"
                  initial={reduce ? false : { scale: 2.2, rotate: -25 }}
                  animate={{ scale: 1, rotate: -8 }}
                  transition={{ duration: 0.3, ease: ease.outQuint }}
                  onAnimationStart={() => tvSounds.play('thud')}
                  style={{
                    fontFamily: displayFont,
                    fontSize: 34,
                    color: real ? '#0d7a4a' : colors.signalDeep,
                    border: `4px solid ${real ? '#0d7a4a' : colors.signalDeep}`,
                  }}
                >
                  {real ? theme.tv.stamps.real : theme.tv.stamps.remix}
                </motion.span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function HuntReveal({ mission, beat }: { mission: BrainRevealPublicView; beat: number }) {
  const reduce = useReducedMotion();
  if (!('things' in mission.puzzle) || !('intruder' in mission.solution)) return null;
  const { things } = mission.puzzle;
  const { intruder } = mission.solution;
  return (
    <div className="flex flex-col items-center gap-8">
      <Title>{theme.tv.intruder}</Title>
      <ul className="flex max-w-[1700px] flex-wrap justify-center gap-6">
        {things.map((t, i) => (
          <li key={t} className="relative px-8 py-5" style={{ ...paperStyle(), color: colors.ink }}>
            <span style={answerStyle(36)}>{t}</span>
            {i === intruder && beat >= 1 && (
              <svg
                data-truth=""
                className="pointer-events-none absolute -inset-4"
                viewBox="0 0 100 60"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={{ width: 'calc(100% + 32px)', height: 'calc(100% + 32px)' }}
              >
                <motion.ellipse
                  cx={50}
                  cy={30}
                  rx={47}
                  ry={26}
                  fill="none"
                  stroke={colors.signal}
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                  style={{ strokeWidth: 8, transformOrigin: '50px 30px' }}
                  initial={reduce ? false : { scale: 1.5, rotate: -25 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ duration: 0.7, ease: ease.outCubic }}
                  onAnimationStart={() => tvSounds.play('thud')}
                />
              </svg>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BrainReveal({
  view,
  mission,
  missionId,
  revealKey,
}: {
  view: TimecrewHostView;
  mission: BrainRevealPublicView;
  missionId: string;
  revealKey: string;
}) {
  const stamps = missionId === 'realOrRemix' ? mission.steps : 1;
  const beats = Array.from({ length: stamps }, (_, i) => 900 + i * 900);
  const beat = useBeats(revealKey, beats);
  // The solution's arrival is the loud moment; it waits its turn after GUS's reveal line.
  const key = beat >= 1 ? `${revealKey}:solution` : null;
  useLoudEffect(key, 1000 + stamps * 300);
  const shown = useHadTurn(key) ? beat : 0;
  return (
    <div className="flex flex-col items-center justify-center gap-8" style={body}>
      {missionId === 'timelineSort' && <TimelineReveal mission={mission} beat={shown} />}
      {missionId === 'estimate' && <EstimateReveal view={view} mission={mission} beat={shown} />}
      {missionId === 'realOrRemix' && <RealOrRemixReveal mission={mission} beat={shown} />}
      {missionId === 'anachronismHunt' && <HuntReveal mission={mission} beat={shown} />}
      {shown >= 1 && <Scores view={view} mission={mission} />}
    </div>
  );
}
