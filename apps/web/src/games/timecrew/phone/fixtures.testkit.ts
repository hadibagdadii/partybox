/**
 * Real phone views from engine games, one per screen and variant, for the phone tests. Imports the
 * engine's test entry, so only tests may use it.
 */
import type { TimecrewPlayerView } from '@partybox/timecrew/client';
import { playStates, timecrewModule, type GameRun } from '@partybox/timecrew/testing';
import { ballotGroups, missionMine, missionShown } from './mission-view';
import { pickScreen, type ScreenId } from './screen';

export type Variant =
  | ScreenId
  | 'voteMatchup'
  | 'voteGallery'
  | 'crewStrip'
  | 'crewRollerRoll'
  | 'duelWrite'
  | 'duelVote'
  | 'repairIdle'
  /** A ballot that shows one of your own answers. */
  | 'voteOwn'
  /** Fake History's list with your own lie on it. */
  | 'fakeOwn';

export const runs: GameRun[] = [
  { players: 5, mode: 'solo', seed: 11 },
  { players: 20, mode: 'solo', seed: 12 },
  { players: 20, mode: 'crews', seed: 13 },
  { players: 6, mode: 'solo', seed: 14 },
  { players: 8, mode: 'crews', seed: 15 },
  { players: 4, mode: 'solo', seed: 16 },
  { players: 12, mode: 'solo', seed: 17 },
];

function variantsOf(view: TimecrewPlayerView): Variant[] {
  const screen = pickScreen(view);
  // The repair fixture is one with items to play; a repair with none is the idle one.
  const idleRepair = screen === 'repair' && view.legalActions.length === 0;
  const out: Variant[] = [idleRepair ? 'repairIdle' : screen];
  if (screen === 'vote') {
    const shown = missionShown(view);
    out.push(shown?.stage === 'stars' ? 'voteGallery' : 'voteMatchup');
    if (view.phase === 'duel') out.push('duelVote');
    const mine = missionMine(view);
    const groups = shown ? ballotGroups(shown, mine) : [];
    if (groups.some((g) => g.answers.some((a) => mine.ownIds.includes(a.id)))) out.push('voteOwn');
  }
  if (screen === 'fakePick') {
    const own = missionMine(view).ownIds;
    if (missionShown(view)?.options.some((o) => own.includes(o.id))) out.push('fakeOwn');
  }
  if (screen === 'write' && view.phase === 'duelWrite') out.push('duelWrite');
  if (view.mode === 'crews') {
    out.push('crewStrip');
    if (screen === 'roll') out.push('crewRollerRoll');
  }
  return out;
}

let cache: Map<Variant, TimecrewPlayerView> | null = null;

/** The first view of each screen and variant seen across the runs. */
export function fixtures(): Map<Variant, TimecrewPlayerView> {
  if (cache) return cache;
  const found = new Map<Variant, TimecrewPlayerView>();
  for (const run of runs) {
    for (const s of playStates(run)) {
      for (const player of s.players) {
        const view = timecrewModule.getPlayerView(s, player.id) as TimecrewPlayerView;
        for (const v of variantsOf(view)) if (!found.has(v)) found.set(v, view);
      }
    }
  }
  cache = found;
  return found;
}

export function fixture(variant: Variant): TimecrewPlayerView {
  const view = fixtures().get(variant);
  if (!view) throw new Error(`no fixture for ${variant}`);
  return structuredClone(view);
}
