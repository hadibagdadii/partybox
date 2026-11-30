/**
 * Creative answers on the TV. During the ballot they are text only: no author, no votes. At the
 * reveal the votes (or stars) land on each slip one by one, then the authors flip in, then the
 * winner gets the stamp, which is the screen's one loud effect.
 *
 * Up to 8 entrants (or 7 crews) are matchups side by side; from 9, the featured matchups and the
 * gallery grid share one layout, so 20 answers fit with their stars.
 */
import {
  theme,
  type BallotAnswer,
  type BallotPublicView,
  type CreativeRevealPublicView,
  type GroupKind,
  type MissionPlacement,
  type RevealedAnswer,
  type TimecrewHostView,
} from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { Fragment } from 'react';
import { colors, ease } from '../../tokens';
import { useBeats } from '../beats';
import { Hideable } from '../hide';
import type { Box } from '../../board/layout';
import { BODY, galleryLayout, matchupLayout, VS, type Slip } from '../layout';
import { at, displayFont, paperStyle, PawnChip, SlipText, textFont } from '../parts';
import { useHadTurn, useLoudEffect } from '../spotlight';
import { tvSounds } from '../sound';

type Answer = BallotAnswer & Partial<Pick<RevealedAnswer, 'entrantId' | 'votes'>>;
interface Group {
  id: string;
  kind: GroupKind;
  answers: Answer[];
}

/** When the reveal's beats land, in ms: votes start, authors flip, the winner stamp. */
const VOTES_AT = 400;
const VOTE_STAGGER = 110;
const AUTHORS_AT = 2600;
const STAMP_MS = 1300;

/** How the answers are placed: matchups while every group is one, a grid as soon as one isn't. */
export function placeAnswers(
  groups: readonly Group[],
  area: Box = BODY,
): { answer: Answer; slip: Slip; kind: GroupKind }[] {
  const gallery = groups.some((g) => g.kind === 'grid');
  if (!gallery) {
    const boxes = matchupLayout(
      groups.map((g) => g.answers.length),
      area,
    );
    return groups.flatMap((g, i) =>
      g.answers.map((answer, j) => ({ answer, slip: boxes[i]!.slips[j]!, kind: g.kind })),
    );
  }
  const all = groups.flatMap((g) => g.answers.map((answer) => ({ answer, kind: g.kind })));
  const slips = galleryLayout(all.length, area);
  return all.map((a, i) => ({ ...a, slip: slips[i]! }));
}

function VoteMarks({ count, kind, landed }: { count: number; kind: GroupKind; landed: boolean }) {
  const reduce = useReducedMotion();
  // Few enough marks that the author's name always fits beside them; the rest is a number.
  const shown = Math.min(count, kind === 'grid' ? 5 : 6);
  const star = kind === 'grid';
  return (
    <span
      className="flex items-center gap-1"
      aria-label={star ? theme.tv.stars(count) : theme.tv.votes(count)}
    >
      {Array.from({ length: shown }, (_, i) => (
        <motion.svg
          key={i}
          width={24}
          height={24}
          viewBox="0 0 24 24"
          aria-hidden="true"
          initial={reduce ? false : { y: -160, scale: 1.6, rotate: -40 }}
          animate={landed ? { y: 0, scale: 1, rotate: 0 } : undefined}
          transition={{ delay: (i * VOTE_STAGGER) / 1000, duration: 0.42, ease: ease.outQuint }}
          onAnimationComplete={() => landed && tvSounds.play(star ? 'ding' : 'pop')}
        >
          {star ? (
            <path
              d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.1l1.4-7L2 9.3l7-.8z"
              fill={colors.brass}
              stroke={colors.brassDeep}
            />
          ) : (
            <circle
              cx={12}
              cy={12}
              r={9}
              fill={colors.signal}
              stroke={colors.signalDeep}
              strokeWidth={2}
            />
          )}
        </motion.svg>
      ))}
      {count > shown && (
        <span className="tabular-nums" style={{ fontSize: 24, color: colors.ink }}>
          +{count - shown}
        </span>
      )}
      {count === 0 && landed && <span style={{ fontSize: 24, color: colors.panelEdge }}>0</span>}
    </span>
  );
}

function AnswerSlip({
  view,
  answer,
  slip,
  kind,
  beat,
  winner,
  stamped,
}: {
  view: TimecrewHostView;
  answer: Answer;
  slip: Slip;
  kind: GroupKind;
  beat: number;
  winner: boolean;
  stamped: boolean;
}) {
  const revealed = answer.entrantId !== undefined;
  const name = revealed
    ? (view.contestants.find((c) => c.id === answer.entrantId)?.name ?? '')
    : '';
  const local = (b: { x: number; y: number; w: number; h: number }) => ({
    x: b.x - slip.box.x,
    y: b.y - slip.box.y,
    w: b.w,
    h: b.h,
  });
  return (
    <div data-slip="" style={{ ...at(slip.box) }}>
      <Hideable answerId={answer.id} text={answer.text}>
        <div className="relative h-full w-full" style={paperStyle()}>
          <div className="flex items-center" style={at(local(slip.text))}>
            <SlipText text={answer.text} box={slip.text} max={kind === 'matchup' ? 56 : 44} />
          </div>
          <div className="flex items-center justify-between gap-2" style={at(local(slip.meta))}>
            {revealed && <VoteMarks count={answer.votes ?? 0} kind={kind} landed={beat >= 1} />}
            {revealed && beat >= 2 && (
              <motion.span
                data-author=""
                className="flex min-w-0 items-center gap-2"
                initial={{ scaleY: 0.2 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.3, ease: ease.outCubic }}
                style={{ fontFamily: textFont, fontSize: 26, fontWeight: 700, color: colors.ink }}
              >
                <PawnChip view={view} id={answer.entrantId!} size={28} />
                <span className="truncate" style={{ fontStretch: '85%' }}>
                  {name}
                </span>
              </motion.span>
            )}
          </div>
          {winner && stamped && <WinnerStamp />}
        </div>
      </Hideable>
    </div>
  );
}

function WinnerStamp() {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none absolute -right-3 -top-4 rounded-xl px-3 py-1"
      initial={reduce ? false : { scale: 2.2, rotate: -24 }}
      animate={{ scale: 1, rotate: -8 }}
      transition={{ duration: 0.35, ease: ease.outQuint }}
      onAnimationStart={() => tvSounds.play('thud')}
      style={{
        fontFamily: displayFont,
        fontSize: 30,
        color: colors.signal,
        border: `4px solid ${colors.signal}`,
        background: 'rgba(255,244,222,.92)',
      }}
    >
      {theme.screens.paidPlace(1)}
    </motion.span>
  );
}

/** "vs" between the slips of each matchup. */
function VsMarks({ groups, area }: { groups: readonly Group[]; area: Box }) {
  if (groups.some((g) => g.kind === 'grid')) return null;
  const boxes = matchupLayout(
    groups.map((g) => g.answers.length),
    area,
  );
  return (
    <>
      {boxes.map((b, i) =>
        b.slips.slice(1).map((s, j) => (
          <span
            key={`${i}-${j}`}
            aria-hidden="true"
            className="absolute grid place-items-center"
            style={{
              left: s.box.x - VS,
              top: s.box.y,
              width: VS,
              height: s.box.h,
              fontFamily: displayFont,
              fontSize: 30,
              color: colors.mint,
            }}
          >
            {theme.tv.versus}
          </span>
        )),
      )}
    </>
  );
}

/** The ballot: anonymous answers, nothing else. */
export function BallotAnswers({
  view,
  mission,
  area = BODY,
}: {
  view: TimecrewHostView;
  mission: BallotPublicView;
  area?: Box;
}) {
  const placed = placeAnswers(mission.groups, area);
  return (
    <>
      <VsMarks groups={mission.groups} area={area} />
      {placed.map(({ answer, slip, kind }) => (
        <AnswerSlip
          key={answer.id}
          view={view}
          answer={answer}
          slip={slip}
          kind={kind}
          beat={0}
          winner={false}
          stamped={false}
        />
      ))}
    </>
  );
}

const winnersOf = (placement: readonly MissionPlacement[]) =>
  new Set(placement.filter((p) => p.rank === 1).map((p) => p.entrantId));

/** The reveal: votes land, then authors, then the winner's stamp. */
export function RevealAnswers({
  view,
  mission,
  revealKey,
  area = BODY,
}: {
  view: TimecrewHostView;
  mission: CreativeRevealPublicView;
  revealKey: string;
  area?: Box;
}) {
  const most = Math.max(
    0,
    ...mission.groups.flatMap((g) => g.answers.map((a) => Math.min(a.votes, 10))),
  );
  const beat = useBeats(revealKey, [VOTES_AT, AUTHORS_AT + most * VOTE_STAGGER]);
  const stampKey = beat >= 2 ? `${revealKey}:stamp` : null;
  useLoudEffect(stampKey, STAMP_MS);
  const stamped = useHadTurn(stampKey);
  const winners = winnersOf(mission.placement);
  const placed = placeAnswers(mission.groups, area);
  return (
    <>
      <VsMarks groups={mission.groups} area={area} />
      {placed.map(({ answer, slip, kind }) => (
        <Fragment key={answer.id}>
          <AnswerSlip
            view={view}
            answer={answer}
            slip={slip}
            kind={kind}
            beat={beat}
            winner={answer.entrantId !== undefined && winners.has(answer.entrantId)}
            stamped={stamped}
          />
        </Fragment>
      ))}
    </>
  );
}
