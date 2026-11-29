import type { Rng } from '@partybox/shared';
import { pick } from '../random.js';
import type { AnyMission } from './types.js';

/**
 * The missions that may run next. Families alternate when both exist, and a mission returns only
 * after all but one of the other missions in its family have been played since.
 */
export function eligibleMissions(
  missions: readonly AnyMission[],
  history: readonly string[],
): AnyMission[] {
  const last = missions.find((m) => m.id === history[history.length - 1]);
  const other = missions.filter((m) => m.family !== last?.family);
  const pool = last && other.length > 0 ? other : [...missions];
  const ready = pool.filter((mission) => {
    const at = history.lastIndexOf(mission.id);
    if (at === -1) return true;
    const family = missions.filter((m) => m.family === mission.family);
    if (family.length === 1) return true;
    const since = new Set(
      history.slice(at + 1).filter((id) => family.some((m) => m.id === id && m !== mission)),
    );
    return since.size >= Math.max(1, family.length - 2);
  });
  return ready.length > 0 ? ready : pool;
}

export const chooseMission = (
  missions: readonly AnyMission[],
  history: readonly string[],
  rng: Rng,
): AnyMission => pick(eligibleMissions(missions, history), rng);
