import { theme, type ClientAction, type TimecrewPlayerView } from '@partybox/timecrew/client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { drafts } from '../../../lib/storage';
import { useTurnBuzz } from '../../../lib/vibrate';
import type { PlayerScreenProps } from '../../registry';
import { contestantName } from '../shared';
import { colors } from '../tokens';
import { pickScreen, type ScreenId } from './screen';
import { Boost, Challenge, Fork, Repair, Roll, Shop } from './screens/Board';
import { Estimate, Hunt, Remix, Sort } from './screens/Brain';
import { Audit, NotSeated, Over, Results, Waiting } from './screens/Status';
import { FakePick, Vote, VotesInProgress } from './screens/Voting';
import { CrewPick, Write } from './screens/Writing';
import { StatusStrip } from './StatusStrip';
import type { ScreenProps } from './types';
import { textFont } from './ui';
import { useKeyboardSafe } from './useKeyboardSafe';

const p = theme.phone;

/** Who you face in the duel on screen, or who faces whom if you are watching. */
function DuelBanner({ view }: { view: TimecrewPlayerView }) {
  const you = view.you?.contestantId;
  const duel =
    view.phase === 'duelWrite' && view.duelTurn !== null
      ? view.duelWriting?.[view.duelTurn]
      : view.phase === 'duel'
        ? view.duel
        : null;
  if (!duel) return null;
  const mine = duel.challengerId === you || duel.targetId === you;
  const other = duel.challengerId === you ? duel.targetId : duel.challengerId;
  return (
    <p
      className="px-4 py-2 text-center text-lg font-extrabold [font-stretch:115%]"
      style={{ background: colors.signal, color: colors.ink }}
    >
      {mine
        ? p.duelVs(contestantName(view, other))
        : p.duelWatch(contestantName(view, duel.challengerId), contestantName(view, duel.targetId))}
    </p>
  );
}

function Screen({
  id,
  props,
  playAgain,
  reset,
}: {
  id: ScreenId;
  props: ScreenProps;
  playAgain: (() => void) | null;
  reset: (() => void) | null;
}): ReactNode {
  const { view } = props;
  switch (id) {
    case 'notSeated':
      return <NotSeated />;
    case 'roll':
      return <Roll {...props} />;
    case 'boost':
      return <Boost {...props} />;
    case 'fork':
      return <Fork {...props} />;
    case 'shop':
      return <Shop {...props} />;
    case 'challenge':
      return <Challenge {...props} />;
    case 'repair':
      return <Repair {...props} />;
    case 'write':
      return <Write {...props} />;
    case 'crewPick':
      return <CrewPick {...props} />;
    case 'vote':
      return <Vote {...props} />;
    case 'fakePick':
      return <FakePick {...props} />;
    case 'sort':
      return <Sort {...props} />;
    case 'estimate':
      return <Estimate {...props} />;
    case 'remix':
      return <Remix {...props} />;
    case 'hunt':
      return <Hunt {...props} />;
    case 'votesInProgress':
      return <VotesInProgress />;
    case 'results':
      return <Results view={view} />;
    case 'audit':
      return <Audit view={view} />;
    case 'over':
      return <Over view={view} playAgain={playAgain} reset={reset} />;
    case 'waiting':
      return <Waiting view={view} />;
  }
}

/**
 * The phone: your badge on top, one screen for what you can do now, and its main action docked at
 * the bottom. Every control comes from the view's legal actions; the phone decides no rules.
 */
export function TimecrewPhone({ game, act, seatKey, reset, playAgain }: PlayerScreenProps) {
  const view = game as TimecrewPlayerView;
  const [busy, setBusy] = useState(false);
  useKeyboardSafe();
  useTurnBuzz(view.legalActions.length > 0);

  // Drafts from earlier rounds are stale; a finished game's are all gone.
  useEffect(() => {
    if (view.phase === 'over') drafts.clearSeat(seatKey);
    else drafts.pruneBefore(seatKey, view.round);
  }, [seatKey, view.round, view.phase]);

  const send = useCallback(
    async (action: ClientAction, quiet = false) => {
      setBusy(true);
      try {
        return await act(action, { quiet });
      } finally {
        setBusy(false);
      }
    },
    [act],
  );
  // Each stage gets fresh inputs; its draft is keyed the same way so a refresh finds it again.
  const step = `${view.timer.seq}:${view.duelTurn ?? '-'}`;
  const draftKey = useCallback(
    (kind: string) => drafts.key(seatKey, view.round, `${step}:${kind}`),
    [seatKey, view.round, step],
  );
  const id = pickScreen(view);

  return (
    <div
      className="fixed inset-x-0 mx-auto flex max-w-[520px] flex-col overflow-hidden antialiased"
      style={{
        top: 'var(--tc-vvt, 0px)',
        height: 'var(--tc-vvh, 100dvh)',
        background: `radial-gradient(120% 80% at 50% 0%, ${colors.console}, ${colors.consoleDeep})`,
        color: colors.paper,
        fontFamily: textFont,
      }}
      data-screen={id}
    >
      <StatusStrip view={view} />
      <DuelBanner view={view} />
      <Screen
        key={`${view.round}:${step}:${id}`}
        id={id}
        props={{ view, send, busy, draftKey }}
        playAgain={playAgain}
        reset={reset}
      />
    </div>
  );
}
