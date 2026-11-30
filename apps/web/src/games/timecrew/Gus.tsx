import { motion, useReducedMotion } from 'motion/react';
import { colors } from './tokens';

export type GusMood = 'smug' | 'panicked' | 'bored' | 'proud';
export const GUS_MOODS: readonly GusMood[] = ['smug', 'panicked', 'bored', 'proud'];

/** Each mood's face, on GUS's screen (a 100×70 box). */
function Face({ mood }: { mood: GusMood }) {
  const ink = colors.mint;
  const line = { stroke: ink, strokeWidth: 5, strokeLinecap: 'round', fill: 'none' } as const;
  switch (mood) {
    case 'bored':
      return (
        <g>
          {/* Lids half down, a flat mouth off to one side. */}
          <path d="M22 30h18M60 30h18" {...line} />
          <path d="M25 30a6 5 0 0 0 12 0M63 30a6 5 0 0 0 12 0" fill={ink} />
          <path d="M42 52h20" {...line} />
        </g>
      );
    case 'smug':
      return (
        <g>
          <path d="M20 20l20 4M60 18l20-6" {...line} strokeWidth={4} />
          <path d="M24 32h14M62 32h14" {...line} />
          <path d="M36 50c10 4 22 2 30-6" {...line} />
        </g>
      );
    case 'panicked':
      return (
        <g>
          <circle cx={31} cy={30} r={10} fill="none" stroke={ink} strokeWidth={4} />
          <circle cx={69} cy={30} r={10} fill="none" stroke={ink} strokeWidth={4} />
          <circle cx={31} cy={30} r={3} fill={ink} />
          <circle cx={69} cy={30} r={3} fill={ink} />
          <path d="M34 56c4-6 8 2 12-4s8 2 12-4 6 2 8 0" {...line} strokeWidth={4} />
          <path d="M86 12c-3 5-3 9 0 10s5-4 0-10z" fill={ink} />
        </g>
      );
    case 'proud':
      return (
        <g>
          <path d="M22 34c3-8 15-8 18 0M60 34c3-8 15-8 18 0" {...line} />
          <path d="M30 46c8 12 32 12 40 0z" fill={ink} />
          <path d="M84 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill={colors.brass} />
        </g>
      );
  }
}

/**
 * GUS, the machine's onboard computer: a boxy CRT on stubby legs with an antenna. The antenna
 * wobbles when GUS is panicked; under reduced motion the face changes and nothing else moves.
 */
export function Gus({ mood, size }: { mood: GusMood; size: number }) {
  const reduced = useReducedMotion() ?? false;
  const wobble = mood === 'panicked' && !reduced;
  return (
    <svg
      width={size}
      height={size * 0.92}
      viewBox="0 0 140 130"
      role="img"
      aria-label={`GUS, ${mood}`}
      data-mood={mood}
    >
      <motion.g
        style={{ originX: '70px', originY: '26px' }}
        animate={wobble ? { rotate: [0, -10, 8, -6, 0] } : { rotate: 0 }}
        transition={
          wobble ? { duration: 0.7, repeat: Infinity, repeatDelay: 0.4 } : { duration: 0.2 }
        }
      >
        <path d="M70 26V8" stroke={colors.panelEdge} strokeWidth={5} strokeLinecap="round" />
        <circle cx={70} cy={7} r={6} fill={colors.signal} />
      </motion.g>
      <rect x={18} y={112} width={22} height={12} rx={4} fill={colors.panelEdge} />
      <rect x={100} y={112} width={22} height={12} rx={4} fill={colors.panelEdge} />
      <rect
        x={6}
        y={24}
        width={128}
        height={92}
        rx={20}
        fill={colors.panel}
        stroke={colors.panelEdge}
        strokeWidth={4}
      />
      <rect x={16} y={34} width={100} height={72} rx={14} fill={colors.consoleDeep} />
      <svg x={16} y={34} width={100} height={72} viewBox="0 0 100 70">
        <Face mood={mood} />
      </svg>
      {/* Scanline sheen and two knobs. */}
      <rect x={22} y={38} width={60} height={6} rx={3} fill={colors.paper} opacity={0.08} />
      <circle cx={125} cy={50} r={4} fill={colors.brass} />
      <circle cx={125} cy={66} r={4} fill={colors.signal} />
    </svg>
  );
}
