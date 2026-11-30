import type { TimecrewHostView } from '@partybox/timecrew/client';

/** What the board draws: public facts only, straight from the host view. */
export interface BoardScene {
  /** Contestant ids in seat order: fixes pawn colors and slot order in a crowd. */
  order: string[];
  spaces: Record<string, string>;
  chronons: Record<string, number>;
  tokens: Record<string, number>;
  anomaly: string;
}

export function sceneFromView(view: Pick<TimecrewHostView, 'contestants' | 'anomaly'>): BoardScene {
  const scene: BoardScene = {
    order: view.contestants.map((c) => c.id),
    spaces: {},
    chronons: {},
    tokens: {},
    anomaly: view.anomaly.spaceId,
  };
  for (const c of view.contestants) {
    scene.spaces[c.id] = c.spaceId;
    scene.chronons[c.id] = c.chronons;
    scene.tokens[c.id] = c.tokens;
  }
  return scene;
}

export const cloneScene = (s: BoardScene): BoardScene => ({
  order: [...s.order],
  spaces: { ...s.spaces },
  chronons: { ...s.chronons },
  tokens: { ...s.tokens },
  anomaly: s.anomaly,
});

/** A comparable fingerprint, for tests. */
export const sceneKey = (s: BoardScene): string =>
  JSON.stringify([
    s.order,
    s.order.map((id) => [s.spaces[id], s.chronons[id], s.tokens[id]]),
    s.anomaly,
  ]);
