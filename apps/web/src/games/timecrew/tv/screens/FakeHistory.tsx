/**
 * Fake History on the TV. The pick list is every option in one shuffled list, sentence case, with
 * no truth flag and no authors. At the reveal the truth is stamped, then each fake gets its
 * author's pawn and how many it fooled.
 */
import {
  theme,
  type FakePickPublicView,
  type FakeRevealPublicView,
  type TimecrewHostView,
} from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { colors, ease } from '../../tokens';
import { useBeats } from '../beats';
import { Hideable } from '../hide';
import { pickListLayout, type PickRow } from '../layout';
import { at, displayFont, paperStyle, PawnChip, SlipText, textFont } from '../parts';
import { tvSounds } from '../sound';
import { useHadTurn, useLoudEffect } from '../spotlight';

/** The engine already sends sentence case; this only guards the first letter. */
const sentence = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

function OptionRow({
  row,
  id,
  text,
  tint,
  children,
}: {
  row: PickRow;
  id: string;
  text: string;
  tint?: string;
  children?: React.ReactNode;
}) {
  const local = {
    x: row.text.x - row.box.x,
    y: row.text.y - row.box.y,
    w: row.text.w,
    h: row.text.h,
  };
  const gutter = {
    x: row.gutter.x - row.box.x,
    y: row.gutter.y - row.box.y,
    w: row.gutter.w,
    h: row.gutter.h,
  };
  return (
    <div data-slip="" style={at(row.box)}>
      <Hideable answerId={id} text={text}>
        <div className="relative h-full w-full" style={paperStyle(tint)}>
          <div className="flex items-center" style={at(local)}>
            <SlipText text={sentence(text)} box={row.text} max={34} />
          </div>
          <div className="flex items-center justify-end gap-2" style={at(gutter)}>
            {children}
          </div>
        </div>
      </Hideable>
    </div>
  );
}

export function FakePick({ mission }: { mission: FakePickPublicView }) {
  const rows = pickListLayout(mission.options.length);
  return (
    <>
      {mission.options.map((o, i) => (
        <OptionRow key={o.id} row={rows[i]!} id={o.id} text={o.text} />
      ))}
    </>
  );
}

const TRUTH_AT = 600;
const AUTHORS_AT = 2400;

export function FakeReveal({
  view,
  mission,
  revealKey,
}: {
  view: TimecrewHostView;
  mission: FakeRevealPublicView;
  revealKey: string;
}) {
  const reduce = useReducedMotion();
  const beat = useBeats(revealKey, [TRUTH_AT, AUTHORS_AT]);
  const stampKey = beat >= 1 ? `${revealKey}:truth` : null;
  useLoudEffect(stampKey, 1300);
  const truthShown = useHadTurn(stampKey);
  const rows = pickListLayout(mission.options.length);
  return (
    <>
      {mission.options.map((o, i) => {
        const isTruth = o.truth && truthShown;
        return (
          <OptionRow
            key={o.id}
            row={rows[i]!}
            id={o.id}
            text={o.text}
            tint={isTruth ? '#d8ffe9' : undefined}
          >
            {isTruth && (
              <motion.span
                data-truth=""
                initial={reduce ? false : { scale: 2, rotate: -20 }}
                animate={{ scale: 1, rotate: -6 }}
                transition={{ duration: 0.35, ease: ease.outQuint }}
                onAnimationStart={() => tvSounds.play('thud')}
                className="rounded-lg px-2"
                style={{
                  fontFamily: displayFont,
                  fontSize: 24,
                  color: '#0d7a4a',
                  border: '3px solid #0d7a4a',
                }}
              >
                {theme.tv.truth}
              </motion.span>
            )}
            {!o.truth && beat >= 2 && (
              <motion.span
                className="flex items-center gap-2"
                initial={{ scaleY: 0.2 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.3, ease: ease.outCubic }}
                style={{ fontFamily: textFont, fontSize: 26, fontWeight: 700, color: colors.ink }}
              >
                <span className="flex -space-x-3" data-author="">
                  {o.entrantIds.slice(0, 3).map((id) => (
                    <PawnChip key={id} view={view} id={id} size={30} />
                  ))}
                </span>
                {o.pickedBy.length > 0 && (
                  <span
                    data-fooled=""
                    className="whitespace-nowrap rounded-full px-2 tabular-nums"
                    style={{ background: colors.signal, color: colors.ink, fontSize: 24 }}
                  >
                    {theme.tv.fooled(o.pickedBy.length)}
                  </span>
                )}
              </motion.span>
            )}
          </OptionRow>
        );
      })}
    </>
  );
}
