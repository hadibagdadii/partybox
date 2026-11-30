import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { memo, type CSSProperties, type ReactNode } from 'react';
import type { Box } from '../board/layout';
import { Gus } from '../Gus';
import { PawnToken } from '../Pawn';
import { useSecondsLeft } from '../shared';
import { colors, ease, fonts, pawnStyle } from '../tokens';
import { FOOTER, fitFont, LINE_HEIGHT, MIN_FONT } from './layout';
import { pawnIndexOf } from './mission-view';
import type { GusShown } from './herald';

export const textFont = fonts.text.join(',');
export const displayFont = fonts.display.join(',');

/** Absolutely placed at a stage box. */
export const at = (b: Box): CSSProperties => ({
  position: 'absolute',
  left: b.x,
  top: b.y,
  width: b.w,
  height: b.h,
});

/** Narrow Archivo for answers: more words per line, same height. */
export const answerStyle = (font: number): CSSProperties => ({
  fontFamily: textFont,
  fontStretch: '85%',
  fontSize: font,
  lineHeight: LINE_HEIGHT,
  textWrap: 'pretty',
  overflowWrap: 'anywhere',
});

/** A player's or contestant's pawn, as on the board. */
export const PawnChip = memo(function PawnChip({
  view,
  id,
  size,
}: {
  view: TimecrewHostView;
  id: string;
  size: number;
}) {
  return <PawnToken style={pawnStyle(pawnIndexOf(view, id))} size={size} />;
});

/** A row of pawns: who has acted, never what they sent. */
export function PawnRow({
  view,
  ids,
  size = 44,
  label,
}: {
  view: TimecrewHostView;
  ids: readonly string[];
  size?: number;
  label: string;
}) {
  const reduce = useReducedMotion();
  return (
    <ul aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {ids.map((id) => (
        <motion.li
          key={id}
          initial={reduce ? false : { scale: 0.6, y: 10 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ duration: 0.22, ease: ease.outQuint }}
          title={view.players.find((p) => p.id === id)?.name}
        >
          <PawnChip view={view} id={id} size={size} />
        </motion.li>
      ))}
    </ul>
  );
}

/**
 * A paper slip holding one answer, its text fitted to the slip. `children` go in its meta strip:
 * votes, stars, the author.
 */
export function SlipText({
  text,
  box,
  max = 44,
  color = colors.ink,
}: {
  text: string;
  box: Box;
  max?: number;
  color?: string;
}) {
  const font = fitFont(text.length, box.w, box.h, max);
  return (
    <p
      data-answer-text=""
      className="overflow-hidden"
      style={{ ...answerStyle(font), color, maxHeight: box.h, width: box.w }}
    >
      {text}
    </p>
  );
}

/** The paper look of an answer: warm stock, a punched hole, a soft lift off the console. */
export const paperStyle = (tint: string = colors.paper): CSSProperties => ({
  background: tint,
  borderRadius: 14,
  boxShadow: '0 1px 0 rgba(255,255,255,.6) inset, 0 10px 24px -12px rgba(0,0,0,.7)',
});

/** The brass countdown dial: a ring that drains, with the seconds in the middle. */
export function CountdownDial({
  deadline,
  durationMs,
  size = 84,
}: {
  deadline: number | null;
  durationMs: number;
  size?: number;
}) {
  const left = useSecondsLeft(deadline);
  if (left === null) return null;
  const share = Math.max(0, Math.min(1, (left * 1000) / Math.max(1, durationMs)));
  const r = 42;
  const c = 2 * Math.PI * r;
  const low = left <= 5;
  return (
    <div
      role="timer"
      aria-label={theme.screens.secondsLeft(left)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <circle
          cx={50}
          cy={50}
          r={r}
          fill={colors.consoleDeep}
          stroke={colors.panelEdge}
          strokeWidth={8}
        />
        <circle
          cx={50}
          cy={50}
          r={r}
          fill="none"
          stroke={low ? colors.signal : colors.brass}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 250ms linear' }}
        />
        <text
          x={50}
          y={50}
          textAnchor="middle"
          dominantBaseline="central"
          fill={low ? colors.signal : colors.paper}
          style={{ fontFamily: displayFont, fontSize: 34, fontVariantNumeric: 'tabular-nums' }}
        >
          {left}
        </text>
      </svg>
    </div>
  );
}

/** GUS's strip along the bottom: his face, and the caption, which is always on. */
export function GusStrip({
  gus,
  fallback,
  right,
}: {
  gus: GusShown;
  fallback: string;
  right?: ReactNode;
}) {
  const caption = gus.caption ?? fallback;
  return (
    <div className="flex items-center gap-5" style={at(FOOTER)}>
      <div className="shrink-0">
        <Gus mood={gus.mood ?? 'bored'} size={FOOTER.h - 4} />
      </div>
      <p
        data-testid="caption"
        aria-live="polite"
        className="min-w-0 flex-1 rounded-2xl px-6 py-3 [text-wrap:pretty]"
        style={{
          fontFamily: textFont,
          fontSize: 30,
          lineHeight: 1.15,
          background: colors.paper,
          color: colors.ink,
          maxHeight: FOOTER.h - 8,
          overflow: 'hidden',
        }}
      >
        {caption}
      </p>
      {right && <div className="flex shrink-0 items-center gap-4">{right}</div>}
    </div>
  );
}

/** The smallest text the TV uses, for labels in tight spots. */
export const LABEL = MIN_FONT;
