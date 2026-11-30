/**
 * Duels: while they write, every duel's prompt and which duelists have written. Then each duel's
 * short showdown: the two pawns face off over their answers, the crowd's votes land, the authors
 * flip in, and the winner is named.
 */
import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { colors, ease } from '../../tokens';
import { BODY } from '../layout';
import { answerStyle, displayFont, paperStyle, PawnChip, textFont } from '../parts';

const nameOf = (view: TimecrewHostView, id: string) =>
  view.contestants.find((c) => c.id === id)?.name ?? '';

/** Every duel of the round writes at once; the TV shows prompts and who is done, nothing more. */
export function DuelWriting({ view }: { view: TimecrewHostView }) {
  const duels = view.duelWriting ?? [];
  return (
    <ol
      className="absolute flex flex-col justify-center gap-6"
      style={{ left: BODY.x + 120, top: BODY.y, width: BODY.w - 240, height: BODY.h }}
    >
      {duels.map((d) => (
        <li
          key={d.index}
          className="flex items-center gap-6 rounded-3xl px-8 py-5"
          style={{ ...paperStyle(), color: colors.ink }}
        >
          <Duelist
            view={view}
            id={d.challengerId}
            done={d.written.some((p) => memberOf(view, p, d.challengerId))}
          />
          <p className="flex-1 text-center [text-wrap:balance]" style={answerStyle(38)}>
            {d.promptText}
          </p>
          <Duelist
            view={view}
            id={d.targetId}
            done={d.written.some((p) => memberOf(view, p, d.targetId))}
          />
        </li>
      ))}
    </ol>
  );
}

const memberOf = (view: TimecrewHostView, playerId: string, contestantId: string) =>
  view.players.find((p) => p.id === playerId)?.contestantId === contestantId;

function Duelist({ view, id, done }: { view: TimecrewHostView; id: string; done: boolean }) {
  return (
    <span
      className="flex w-[260px] shrink-0 flex-col items-center gap-1"
      style={{ fontFamily: textFont, fontSize: 28 }}
    >
      <span style={{ opacity: done ? 1 : 0.55 }}>
        <PawnChip view={view} id={id} size={64} />
      </span>
      <span className="max-w-full truncate font-semibold">{nameOf(view, id)}</span>
      <span style={{ fontSize: 24, color: done ? '#0d7a4a' : colors.panelEdge }}>
        {done ? theme.screens.written(1) : theme.tv.writing}
      </span>
    </span>
  );
}

/** The face-off banner above a duel's answers. */
export function DuelBanner({
  view,
  duel,
}: {
  view: TimecrewHostView;
  duel: { challengerId: string; targetId: string; index: number };
}) {
  const reduce = useReducedMotion();
  const total = view.duels.length;
  const side = (id: string, from: number) => (
    <motion.span
      className="flex items-center gap-4"
      initial={reduce ? false : { x: from }}
      animate={{ x: 0 }}
      transition={{ duration: 0.5, ease: ease.outQuint }}
      style={{ fontFamily: displayFont, fontSize: 40, color: colors.paper }}
    >
      <PawnChip view={view} id={id} size={64} />
      <span className="max-w-[560px] truncate">{nameOf(view, id)}</span>
    </motion.span>
  );
  return (
    <div
      className="absolute flex items-center justify-center gap-10"
      style={{ left: BODY.x, top: BODY.y, width: BODY.w, height: 90 }}
    >
      {side(duel.challengerId, -300)}
      <span style={{ fontFamily: displayFont, fontSize: 36, color: colors.signal }}>
        {theme.tv.versus}
      </span>
      {side(duel.targetId, 300)}
      {total > 1 && (
        <span
          className="absolute right-0"
          style={{ fontFamily: textFont, fontSize: 28, color: colors.paperDim }}
        >
          {theme.tv.duelOf(duel.index, total)}
        </span>
      )}
    </div>
  );
}

/** The answers' area for a duel: under the banner. */
export const DUEL_AREA = { x: BODY.x + 160, y: BODY.y + 110, w: BODY.w - 320, h: BODY.h - 110 };

/** The duel's result once paid: who wins the pot. */
export function DuelResult({ view }: { view: TimecrewHostView }) {
  const resolved = [...view.log].reverse().find((e) => e.type === 'duelResolved');
  if (!resolved || resolved.type !== 'duelResolved') return null;
  const text = resolved.winnerId
    ? theme.tv.duelWinner(nameOf(view, resolved.winnerId))
    : theme.tv.duelTie;
  return (
    <p
      className="absolute text-center"
      style={{
        left: BODY.x,
        top: BODY.y + BODY.h - 70,
        width: BODY.w,
        fontFamily: displayFont,
        fontSize: 40,
        color: colors.brass,
      }}
    >
      {text}
    </p>
  );
}
