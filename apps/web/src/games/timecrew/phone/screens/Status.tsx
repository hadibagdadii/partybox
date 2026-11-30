import { theme, type TimecrewPlayerView } from '@partybox/timecrew/client';
import { useEffect } from 'react';
import { buzz } from '../../../../lib/vibrate';
import { Gus } from '../../Gus';
import { PawnToken } from '../../Pawn';
import { contestantName, paradoxLine, playerName } from '../../shared';
import { colors, pawnStyle } from '../../tokens';
import { Frame } from '../Frame';
import { missionMine, missionShown } from '../mission-view';
import { Btn, displayFont, Hint, Panel, Title } from '../ui';
import { RolledDie } from './Board';

const p = theme.phone;

/** Names when there are a few, a count when there are many. */
function waitingLine(view: TimecrewPlayerView): string {
  const ids = view.waitingOn;
  if (ids.length === 0) return p.waitingOnClock;
  if (view.you && ids.includes(view.you.playerId)) return p.waitingOnYou;
  if (ids.length > 3) return p.waitingOnMany(ids.length);
  return p.waitingOn(ids.map((id) => playerName(view, id)).join(', '));
}

/** Always says what is happening and who the game is waiting on. */
export function Waiting({ view }: { view: TimecrewPlayerView }) {
  const mine = missionMine(view);
  const paradox = view.phase === 'paradox' ? paradoxLine(view) : null;
  const me = view.contestants.find((c) => c.id === view.you?.contestantId);
  const board = ['roll', 'boost', 'forks', 'choices'].includes(view.phase);
  const crewmateCalls =
    board && view.you && !view.you.isRoller && me && view.waitingOn.includes(me.rollerId);
  const writing = view.phase === 'mission' || view.phase === 'duelWrite';
  return (
    <Frame>
      <div className="flex items-center gap-3">
        <span className="shrink-0">
          <Gus mood={view.phase === 'paradox' ? 'panicked' : 'bored'} size={64} />
        </span>
        <div className="min-w-0">
          <Title>{theme.phases[view.phase]}</Title>
        </div>
      </div>
      <Hint>{view.herald}</Hint>
      {paradox && (
        <Panel>
          <p className="text-lg font-bold" style={{ color: colors.signal }}>
            {paradox}
          </p>
        </Panel>
      )}
      {view.roll?.value != null && <RolledDie value={view.roll.value} />}
      {view.phase === 'duelWrite' && view.duelWriting && view.duelTurn === null && (
        <Panel>
          <Hint>{p.duelWatchHint}</Hint>
          <ul className="mt-2 flex flex-col gap-1">
            {view.duelWriting.map((d) => (
              <li key={d.index} className="text-lg font-semibold" style={{ color: colors.paper }}>
                {p.duelWatch(
                  contestantName(view, d.challengerId),
                  contestantName(view, d.targetId),
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {writing && mine.answer !== null && (
        <Panel>
          <p className="text-lg font-bold" style={{ color: colors.gain }}>
            {p.youreDone}
          </p>
          <p className="mt-1 text-lg [text-wrap:pretty]" style={{ color: colors.paper }}>
            {p.yourAnswerWas(mine.answer)}
          </p>
        </Panel>
      )}
      {crewmateCalls && me && <Hint>{p.crewmateCalls(playerName(view, me.rollerId))}</Hint>}
      <p
        className="mt-auto rounded-[18px] px-4 py-3 text-lg font-semibold"
        style={{ background: colors.panel, color: colors.paper }}
        role="status"
        data-testid="waiting-on"
      >
        {waitingLine(view)}
      </p>
    </Frame>
  );
}

/** The result of the mission or duel on screen, once it is paid. */
function outcome(view: TimecrewPlayerView): { line: string; amount: number } | null {
  const you = view.you?.contestantId;
  if (view.phase === 'duel') {
    const e = [...view.log].reverse().find((x) => x.type === 'duelResolved');
    if (!e || e.type !== 'duelResolved') return null;
    if (e.challengerId !== you && e.targetId !== you) {
      return e.winnerId
        ? { line: p.duelResult(contestantName(view, e.winnerId)), amount: 0 }
        : { line: p.duelTied, amount: 0 };
    }
    if (!e.winnerId) return { line: p.duelTied, amount: 0 };
    return e.winnerId === you
      ? { line: p.duelWon(e.amount), amount: e.amount }
      : { line: p.duelLost(e.amount), amount: -e.amount };
  }
  const paid = view.log.find((x) => x.type === 'missionPaid');
  if (!paid || paid.type !== 'missionPaid') return null;
  const mine = paid.payouts.find((x) => x.contestantId === you);
  if (!mine || mine.amount === 0) return { line: p.noPayout, amount: 0 };
  return {
    line: `${p.place(mine.rank)} ${p.yourPayout(mine.amount)}${mine.doubled ? ` (${p.doubled})` : ''}`,
    amount: mine.amount,
  };
}

export function Results({ view }: { view: TimecrewPlayerView }) {
  const shown = missionShown(view);
  const result = outcome(view);
  const amount = result?.amount ?? null;
  useEffect(() => {
    if (amount !== null && amount > 0) buzz([40, 60, 40]);
  }, [amount]);
  return (
    <Frame>
      <Title>{shown ? theme.missions[shown.id].name : p.payoutsTitle}</Title>
      <Hint>{p.watchTv}</Hint>
      {result ? (
        <Panel
          style={{
            background: result.amount > 0 ? colors.brass : colors.panel,
            boxShadow: 'none',
          }}
        >
          <p
            className="text-2xl font-extrabold [text-wrap:balance]"
            style={{ color: result.amount > 0 ? colors.ink : colors.paper }}
            role="status"
          >
            {result.line}
          </p>
        </Panel>
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <Gus mood="smug" size={120} />
        </div>
      )}
    </Frame>
  );
}

export function Audit({ view }: { view: TimecrewPlayerView }) {
  const audit = view.audit;
  const left = audit ? audit.total - audit.awards.length : 0;
  return (
    <Frame>
      <div className="flex items-center gap-3">
        <Gus mood="proud" size={64} />
        <Title>{p.auditTitle}</Title>
      </div>
      <Hint>{view.herald}</Hint>
      <ul className="flex flex-col gap-2">
        {audit?.awards.map((a) => {
          const mine = view.you ? a.winnerIds.includes(view.you.contestantId) : false;
          return (
            <li key={a.id}>
              <Panel style={mine ? { background: colors.brass, boxShadow: 'none' } : undefined}>
                <p
                  className="text-xl font-extrabold"
                  style={{ color: mine ? colors.ink : colors.paper }}
                >
                  {theme.awards[a.id].name}
                </p>
                <p style={{ color: mine ? colors.ink : colors.paperDim }}>
                  {a.winnerIds.map((id) => contestantName(view, id)).join(', ')}
                </p>
              </Panel>
            </li>
          );
        })}
      </ul>
      {left > 0 && <Hint>{p.awardsLeft(left)}</Hint>}
    </Frame>
  );
}

export function Over({
  view,
  playAgain,
  reset,
}: {
  view: TimecrewPlayerView;
  playAgain: (() => void) | null;
  reset: (() => void) | null;
}) {
  const winners = view.winners ?? [];
  const won = view.you ? winners.includes(view.you.contestantId) : false;
  useEffect(() => {
    if (won) buzz([60, 40, 60, 40, 120]);
  }, [won]);
  const ranked = view.contestants
    .map((c, index) => ({ c, index }))
    .sort((a, b) => a.c.rank - b.c.rank);
  return (
    <Frame
      dock={
        (playAgain || reset) && (
          <>
            {playAgain && (
              <Btn tone="go" onClick={playAgain}>
                {p.playAgain}
              </Btn>
            )}
            {reset && (
              <Btn tone="quiet" onClick={reset}>
                {p.backToLobby}
              </Btn>
            )}
          </>
        )
      }
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <Gus mood="proud" size={110} />
        <Title>
          {won ? p.youWon : p.winners(winners.map((id) => contestantName(view, id)).join(', '))}
        </Title>
      </div>
      <p className="text-lg font-bold" style={{ color: colors.mint }}>
        {p.standings}
      </p>
      <ol className="flex flex-col gap-1.5">
        {ranked.map(({ c, index }) => (
          <li
            key={c.id}
            className="flex min-h-12 items-center gap-3 rounded-[16px] px-3"
            style={{
              background: c.id === view.you?.contestantId ? colors.panelEdge : colors.panel,
              color: colors.paper,
            }}
          >
            <span className="w-8 tabular-nums" style={{ fontFamily: displayFont }}>
              {c.rank}
            </span>
            <PawnToken style={pawnStyle(index)} size={32} />
            <span className="min-w-0 flex-1 truncate text-lg font-semibold">{c.name}</span>
            <span
              className="tabular-nums"
              style={{ color: colors.brass, fontFamily: displayFont }}
              aria-label={theme.screens.tokens(c.tokens)}
            >
              {c.tokens}
            </span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

export function NotSeated() {
  return (
    <Frame>
      <Title>{p.notSeated}</Title>
    </Frame>
  );
}
