/**
 * While players write or answer: the prompt as a paper work order pinned to the era, and for brain
 * missions the puzzle everyone is looking at. Never what anyone sent.
 */
import { theme, type BrainPuzzleView } from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { colors, ease } from '../../tokens';
import { BODY, fitFont } from '../layout';
import { answerStyle, displayFont, paperStyle, textFont } from '../parts';

const CARD = { w: 1240, h: 440 };

export function WorkOrder({ text, sub }: { text: string; sub?: string }) {
  const reduce = useReducedMotion();
  const font = fitFont(text.length, CARD.w - 120, CARD.h - 140, 64);
  return (
    <motion.section
      key={text}
      initial={reduce ? false : { y: 40, rotate: -1.5, scale: 0.96 }}
      animate={{ y: 0, rotate: -0.6, scale: 1 }}
      transition={{ duration: 0.45, ease: ease.outQuint }}
      className="relative flex flex-col justify-center gap-4 px-[60px]"
      style={{ ...paperStyle(), width: CARD.w, minHeight: CARD.h, color: colors.ink }}
    >
      {/* Punched holes along the edge, like an agency work order. */}
      <div className="absolute left-5 top-6 flex flex-col gap-9" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span
            key={i}
            className="block h-4 w-4 rounded-full"
            style={{ background: colors.consoleDeep, opacity: 0.25 }}
          />
        ))}
      </div>
      <p
        className="[text-wrap:balance]"
        style={{ ...answerStyle(font), fontStretch: '100%', fontWeight: 650 }}
      >
        {text}
      </p>
      {sub && <p style={{ fontFamily: textFont, fontSize: 30, color: colors.panel }}>{sub}</p>}
    </motion.section>
  );
}

/** The part of a brain puzzle everyone sees while answering. */
export function PuzzleBoard({
  puzzle,
  step,
  steps,
}: {
  puzzle: BrainPuzzleView;
  step: number;
  steps: number;
}) {
  const chip = 'rounded-2xl px-6 py-4';
  const style = { ...answerStyle(34), background: colors.panel, color: colors.paper };
  if ('tiles' in puzzle) {
    return (
      <ul className="grid w-[1400px] grid-cols-2 gap-4">
        {puzzle.tiles.map((t) => (
          <li key={t.id} className={chip} style={style}>
            {t.label}
          </li>
        ))}
      </ul>
    );
  }
  if ('statements' in puzzle) {
    return (
      <div className="flex flex-col items-center gap-3">
        <p style={{ fontFamily: displayFont, fontSize: 30, color: colors.mint }}>
          {step + 1} / {steps}
        </p>
        <p
          className={`${chip} max-w-[1400px] text-center`}
          style={{ ...style, ...answerStyle(44), background: colors.panel, color: colors.paper }}
        >
          {puzzle.statements[0]}
        </p>
      </div>
    );
  }
  if ('things' in puzzle) {
    return (
      <ul className="flex max-w-[1600px] flex-wrap justify-center gap-4">
        {puzzle.things.map((t) => (
          <li key={t} className={chip} style={style}>
            {t}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <p className={chip} style={{ ...style, fontSize: 40 }}>
      {puzzle.unit}
    </p>
  );
}

/** Writing, crew picks, or answering a brain puzzle. */
export function PromptStage({
  promptText,
  hint,
  puzzle,
}: {
  promptText: string;
  hint: string;
  puzzle?: { puzzle: BrainPuzzleView; step: number; steps: number };
}) {
  return (
    <div
      className="absolute flex flex-col items-center justify-center gap-10"
      style={{ left: BODY.x, top: BODY.y, width: BODY.w, height: BODY.h }}
    >
      <WorkOrder text={promptText} sub={puzzle ? undefined : hint} />
      {puzzle && <PuzzleBoard {...puzzle} />}
    </div>
  );
}

export const writingLabel = (stage: string): string =>
  stage === 'crewPick' ? theme.tv.picking : theme.tv.writing;
