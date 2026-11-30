/**
 * The mission on the TV, as one tagged union. The engine projects each mini game's own public view
 * (typed in the engine's public-views.ts); this narrows it once by mission and stage so screens
 * never cast.
 */
import type {
  BallotPublicView,
  BrainAnswerPublicView,
  BrainRevealPublicView,
  CreativeRevealPublicView,
  CrewPickPublicView,
  FakePickPublicView,
  FakeRevealPublicView,
  MissionId,
  TimecrewHostView,
  WritePublicView,
} from '@partybox/timecrew/client';
import { MISSION_IDS } from '@partybox/timecrew/client';

export type TvMission =
  | { kind: 'write'; v: WritePublicView }
  | { kind: 'crewPick'; v: CrewPickPublicView }
  | { kind: 'ballot'; v: BallotPublicView }
  | { kind: 'creativeReveal'; v: CreativeRevealPublicView }
  | { kind: 'pick'; v: FakePickPublicView }
  | { kind: 'fakeReveal'; v: FakeRevealPublicView }
  | { kind: 'brainAnswer'; v: BrainAnswerPublicView }
  | { kind: 'brainReveal'; v: BrainRevealPublicView };

export interface TvMissionInfo {
  missionId: MissionId;
  /** The running duel, when this is one. */
  duel: { challengerId: string; targetId: string; index: number } | null;
  shown: TvMission;
}

const isMissionId = (id: string): id is MissionId =>
  (MISSION_IDS as readonly string[]).includes(id);

const BRAIN: readonly MissionId[] = ['timelineSort', 'estimate', 'realOrRemix', 'anachronismHunt'];

export const isBrain = (id: MissionId): boolean => BRAIN.includes(id);

/** What a mission's public view is, given which mini game made it. */
export function classify(missionId: MissionId, raw: { stage: string }): TvMission {
  const stage = raw.stage;
  // The engine checks each view against these types with `satisfies`; this only picks the branch.
  const v = raw as never;
  if (stage === 'write') return { kind: 'write', v };
  if (stage === 'crewPick') return { kind: 'crewPick', v };
  if (isBrain(missionId)) {
    return stage === 'reveal' || stage === 'done'
      ? { kind: 'brainReveal', v }
      : { kind: 'brainAnswer', v };
  }
  if (missionId === 'fakeHistory') {
    return stage === 'pick' ? { kind: 'pick', v } : { kind: 'fakeReveal', v };
  }
  return stage === 'ballot' || stage === 'stars'
    ? { kind: 'ballot', v }
    : { kind: 'creativeReveal', v };
}

export function tvMission(view: TimecrewHostView): TvMissionInfo | null {
  if (view.duel) {
    const { challengerId, targetId, index } = view.duel;
    return {
      missionId: 'showdown',
      duel: { challengerId, targetId, index },
      shown: classify('showdown', view.duel.view),
    };
  }
  if (!view.mission || !isMissionId(view.mission.id)) return null;
  return {
    missionId: view.mission.id,
    duel: null,
    shown: classify(view.mission.id, view.mission.view),
  };
}

/** Whether answers are on screen for the host to hide: ballots, the pick list, and reveals. */
export function hideable(shown: TvMission): boolean {
  switch (shown.kind) {
    case 'ballot':
    case 'pick':
      return true;
    case 'creativeReveal':
    case 'fakeReveal':
      return shown.v.stage === 'reveal';
    default:
      return false;
  }
}

/** A player's pawn: their contestant's place in the standings order, so crewmates share it. */
export function pawnIndexOf(view: TimecrewHostView, playerOrContestantId: string): number {
  const player = view.players.find((p) => p.id === playerOrContestantId);
  const contestantId = player?.contestantId ?? playerOrContestantId;
  return Math.max(
    0,
    view.contestants.findIndex((c) => c.id === contestantId),
  );
}
