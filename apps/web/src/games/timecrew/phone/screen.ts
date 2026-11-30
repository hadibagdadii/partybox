/** Which phone screen to show: picked from the phase, your legal actions, and the mission stage. */
import type { ClientAction, TimecrewPlayerView } from '@partybox/timecrew/client';
import { missionShown, REVEAL_STAGES, VOTING_STAGES } from './mission-view';

export type ScreenId =
  | 'notSeated'
  | 'roll'
  | 'boost'
  | 'fork'
  | 'shop'
  | 'challenge'
  | 'repair'
  | 'write'
  | 'crewPick'
  | 'vote'
  | 'fakePick'
  | 'sort'
  | 'estimate'
  | 'remix'
  | 'hunt'
  | 'votesInProgress'
  | 'results'
  | 'audit'
  | 'over'
  | 'waiting';

export const SCREEN_IDS: readonly ScreenId[] = [
  'notSeated',
  'roll',
  'boost',
  'fork',
  'shop',
  'challenge',
  'repair',
  'write',
  'crewPick',
  'vote',
  'fakePick',
  'sort',
  'estimate',
  'remix',
  'hunt',
  'votesInProgress',
  'results',
  'audit',
  'over',
  'waiting',
];

const submitScreen = (
  action: Extract<ClientAction, { type: 'submit' }>,
  view: TimecrewPlayerView,
) => {
  switch (action.answer.kind) {
    case 'text':
      return 'write';
    case 'order':
      return 'sort';
    case 'number':
      return 'estimate';
    case 'choices':
      return missionShown(view)?.id === 'anachronismHunt' ? 'hunt' : 'remix';
  }
};

export function pickScreen(view: TimecrewPlayerView): ScreenId {
  if (!view.you) return 'notSeated';
  if (view.phase === 'over') return 'over';
  if (view.phase === 'audit') return 'audit';
  const first = view.legalActions[0];
  if (first) {
    switch (first.type) {
      case 'roll':
        return 'roll';
      case 'useBoost':
        return 'boost';
      case 'chooseFork':
        return 'fork';
      case 'buy':
        return 'shop';
      case 'challenge':
        return 'challenge';
      case 'useItem':
        return 'repair';
      case 'crewPick':
        return 'crewPick';
      case 'submit':
        return submitScreen(first, view);
      case 'vote':
        return missionShown(view)?.id === 'fakeHistory' ? 'fakePick' : 'vote';
      case 'pass':
        // A lone pass: boost and shop always offer something else first, repair may not.
        if (view.phase === 'repair') return 'repair';
        return view.phase === 'boost' ? 'boost' : 'shop';
    }
  }
  if (view.phase === 'repair') return 'repair';
  const shown = missionShown(view);
  if (shown && (view.phase === 'mission' || view.phase === 'duel')) {
    if (VOTING_STAGES.includes(shown.stage)) return 'votesInProgress';
    if (REVEAL_STAGES.includes(shown.stage)) return 'results';
  }
  return 'waiting';
}
