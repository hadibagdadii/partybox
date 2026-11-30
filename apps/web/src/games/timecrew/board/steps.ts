/**
 * Public events in, board motion steps out. A step says what moves and what fires; the layout
 * turns it into pixels. Every pawn that moves in the same jump hops in one step, together.
 */
import {
  BOARD,
  spaceAt,
  type GusCard,
  type RepairItem,
  type TimecrewEvent,
} from '@partybox/timecrew/client';
import type { QueueStep } from '../../../lib/motion-queue';
import { timing } from '../tokens';
import { cloneScene, type BoardScene } from './scene';

export type StepKind =
  'hop' | 'warp' | 'glitch' | 'float' | 'card' | 'item' | 'token' | 'pop' | 'quiet';

export interface Warp {
  id: string;
  from: string;
  to: string;
}

export interface Float {
  id: string;
  delta: number;
}

export type PopKind = 'itemGain' | 'itemLoss' | 'bought' | 'frozen' | 'doubleDown';

export interface ItemFx {
  item: RepairItem;
  by: string;
  target?: string;
  amount?: number;
}

export interface BoardStep extends QueueStep<BoardScene> {
  kind: StepKind;
  /** Every space a hopping pawn stands on, its start first. All hops advance on the same beat. */
  hops: Record<string, string[]>;
  warps: Warp[];
  floats: Float[];
  pops: { id: string; kind: PopKind }[];
  glitch: { from: string; to: string } | null;
  /** Fix Tokens flying from the anomaly to buyers. */
  tokens: { id: string; from: string }[];
  item: ItemFx | null;
  card: { id: string; card: GusCard } | null;
  /** Spaces the camera frames, for single-focus moments only. Null keeps the full board. */
  focus: string[] | null;
  /** Ms into the step that the effects start: focused steps wait for the camera to arrive. */
  lead: number;
  /** The event that made this step, for GUS's mood. */
  source: TimecrewEvent['type'];
}

const blank = (
  kind: StepKind,
  source: TimecrewEvent['type'],
  before: BoardScene,
): Omit<BoardStep, 'after' | 'duration' | 'touched'> => ({
  kind,
  source,
  before,
  long: false,
  hops: {},
  warps: [],
  floats: [],
  pops: [],
  glitch: null,
  tokens: [],
  item: null,
  card: null,
  focus: null,
  lead: 0,
});

/** Focused steps leave room for the camera to ease in, hold, and ease out. */
const focusedLength = (effect: number) =>
  Math.max(effect + timing.cameraIn, timing.cameraIn + timing.cameraHold) + timing.cameraOut;

const previous = (id: string): string => {
  const before = BOARD.filter((s) => s.next.includes(id));
  return (before.find((s) => !s.shortcut) ?? before[0]!).id;
};

/** The spaces from `from` to `to` along the track, if it is a short walk either way. */
function trackPath(from: string, to: string, most = 3): string[] | null {
  for (const step of [(id: string) => spaceAt(id).next[0]!, previous]) {
    const path = [from];
    let at = from;
    for (let i = 0; i < most; i++) {
      at = step(at);
      path.push(at);
      if (at === to) return path;
    }
  }
  return null;
}

const floatLength = (n: number) => timing.float + timing.floatStagger * Math.max(0, n - 1);

const applyFloats = (scene: BoardScene, floats: Float[]) => {
  for (const f of floats) {
    scene.chronons[f.id] = Math.max(0, (scene.chronons[f.id] ?? 0) + f.delta);
  }
};

function popOf(e: TimecrewEvent): { id: string; kind: PopKind } | null {
  switch (e.type) {
    case 'itemGained':
      return { id: e.contestantId, kind: 'itemGain' };
    case 'itemLost':
      return { id: e.contestantId, kind: 'itemLoss' };
    case 'bought':
      return { id: e.contestantId, kind: 'bought' };
    case 'frozenSkip':
      return { id: e.contestantId, kind: 'frozen' };
    default:
      return null;
  }
}

/** Events whose motion reads as part of the hop around them. */
const ridesAlong = (e: TimecrewEvent) => e.type === 'reachedAnomaly' || e.type === 'boosted';

export interface StepsResult {
  steps: BoardStep[];
  scene: BoardScene;
}

/**
 * Builds steps for `events`, starting from `scene`. `truth` is the real state after them: moves
 * the log does not spell out (an era swap) go straight there, and the queue settles on it anyway.
 */
export function stepsFor(
  start: BoardScene,
  events: readonly TimecrewEvent[],
  truth: BoardScene,
): StepsResult {
  const steps: BoardStep[] = [];
  let scene = cloneScene(start);

  const push = (
    base: Omit<BoardStep, 'after' | 'duration' | 'touched'>,
    after: BoardScene,
    duration: number,
    touched: string[],
  ) => {
    steps.push({ ...base, after, duration, touched });
    scene = after;
  };

  for (let i = 0; i < events.length; i++) {
    const e = events[i]!;
    switch (e.type) {
      case 'moved': {
        // Every move in this run of events hops together.
        const after = cloneScene(scene);
        const step = blank('hop', 'moved', scene);
        let j = i;
        for (; j < events.length; j++) {
          const m = events[j]!;
          if (m.type === 'moved') {
            const from = after.spaces[m.contestantId] ?? m.path[0]!;
            const prior = step.hops[m.contestantId];
            step.hops[m.contestantId] = prior ? [...prior, ...m.path] : [from, ...m.path];
            after.spaces[m.contestantId] = m.path.at(-1)!;
          } else if (!ridesAlong(m)) break;
        }
        i = j - 1;
        const ticks = Math.max(...Object.values(step.hops).map((p) => p.length - 1));
        push(step, after, ticks * timing.hop + timing.hopSettle, Object.keys(step.hops));
        break;
      }
      case 'batch': {
        const after = cloneScene(scene);
        if (e.space === 'wormhole') {
          const step = blank('warp', 'batch', scene);
          for (const r of e.results) {
            if (!r.to) continue;
            step.warps.push({ id: r.contestantId, from: after.spaces[r.contestantId]!, to: r.to });
            after.spaces[r.contestantId] = r.to;
          }
          push(
            step,
            after,
            timing.warp,
            step.warps.map((w) => w.id),
          );
          break;
        }
        const step = blank(e.space === 'gus' ? 'card' : 'float', 'batch', scene);
        for (const r of e.results) {
          if (r.delta) step.floats.push({ id: r.contestantId, delta: r.delta });
          if (r.withId && r.delta) step.floats.push({ id: r.withId, delta: -r.delta });
          if (r.card === 'whipRound') {
            for (const id of after.order) {
              if (id === r.contestantId) continue;
              const paid = Math.min(1, after.chronons[id] ?? 0);
              if (paid) step.floats.push({ id, delta: -paid });
            }
          }
          if (r.to) {
            const from = after.spaces[r.contestantId]!;
            const path = trackPath(from, r.to);
            if (path) step.hops[r.contestantId] = path;
            else step.warps.push({ id: r.contestantId, from, to: r.to });
            after.spaces[r.contestantId] = r.to;
          }
        }
        // Paradox swaps set both purses; floats are what each side saw change.
        if (e.space === 'paradox') {
          for (const r of e.results) {
            if (!r.withId || !r.delta) continue;
            const mine = after.chronons[r.contestantId] ?? 0;
            after.chronons[r.contestantId] = after.chronons[r.withId] ?? 0;
            after.chronons[r.withId] = mine;
          }
        } else applyFloats(after, step.floats);
        if (!step.floats.length && !step.warps.length && !Object.keys(step.hops).length) {
          push(blank('quiet', 'batch', scene), after, 0, []);
          break;
        }
        const hopTicks = Math.max(0, ...Object.values(step.hops).map((p) => p.length - 1));
        const length = Math.max(
          step.floats.length ? floatLength(step.floats.length) : 0,
          step.warps.length ? timing.warp : 0,
          hopTicks ? hopTicks * timing.hop + timing.hopSettle : 0,
        );
        const touched = [
          ...step.floats.map((f) => f.id),
          ...step.warps.map((w) => w.id),
          ...Object.keys(step.hops),
        ];
        push(step, after, length, [...new Set(touched)]);
        break;
      }
      case 'paradox': {
        if (e.event !== 'swapEras') {
          push(blank('quiet', 'paradox', scene), cloneScene(scene), 0, []);
          break;
        }
        const after = cloneScene(scene);
        const step = blank('warp', 'paradox', scene);
        for (const id of scene.order) {
          const to = truth.spaces[id];
          if (!to || to === scene.spaces[id]) continue;
          step.warps.push({ id, from: scene.spaces[id]!, to });
          after.spaces[id] = to;
        }
        push(
          step,
          after,
          step.warps.length ? timing.warp : 0,
          step.warps.map((w) => w.id),
        );
        break;
      }
      case 'anomalyMoved': {
        const after = cloneScene(scene);
        after.anomaly = e.spaceId;
        const step = blank('glitch', 'anomalyMoved', scene);
        step.glitch = { from: scene.anomaly, to: e.spaceId };
        step.focus = [e.spaceId];
        step.lead = timing.cameraIn;
        push(step, after, focusedLength(timing.glitch), ['anomaly']);
        break;
      }
      case 'tokenBought': {
        // Everyone who buys in one go shares a step; only a lone buyer gets the camera.
        const after = cloneScene(scene);
        const step = blank('token', 'tokenBought', scene);
        let j = i;
        for (; j < events.length; j++) {
          const t = events[j]!;
          if (t.type !== 'tokenBought') break;
          step.tokens.push({ id: t.contestantId, from: scene.anomaly });
          after.tokens[t.contestantId] = (after.tokens[t.contestantId] ?? 0) + 1;
          after.chronons[t.contestantId] = Math.max(
            0,
            (after.chronons[t.contestantId] ?? 0) - t.price,
          );
        }
        i = j - 1;
        const lone = step.tokens.length === 1;
        if (lone) {
          step.focus = [scene.anomaly, scene.spaces[step.tokens[0]!.id]!];
          step.lead = timing.cameraIn;
        }
        const fly = timing.tokenFly + timing.floatStagger * (step.tokens.length - 1);
        push(
          step,
          after,
          lone ? focusedLength(fly) : fly,
          step.tokens.map((t) => t.id),
        );
        break;
      }
      case 'itemUsed': {
        const after = cloneScene(scene);
        const step = blank('item', 'itemUsed', scene);
        step.item = { item: e.item, by: e.contestantId, target: e.targetId, amount: e.amount };
        if (e.item === 'pickpocket' && e.targetId && e.amount) {
          step.floats.push(
            { id: e.targetId, delta: -e.amount },
            { id: e.contestantId, delta: e.amount },
          );
          applyFloats(after, step.floats);
        }
        const targeted = (e.item === 'freezeRay' || e.item === 'pickpocket') && e.targetId;
        if (targeted) {
          step.focus = [scene.spaces[e.contestantId]!, scene.spaces[e.targetId!]!];
          step.lead = timing.cameraIn;
        }
        const touched = [e.contestantId, ...(e.targetId ? [e.targetId] : [])];
        push(step, after, targeted ? focusedLength(timing.item) : timing.item, touched);
        break;
      }
      case 'itemGained':
      case 'itemLost':
      case 'bought':
      case 'frozenSkip': {
        const step = blank('pop', e.type, scene);
        let j = i;
        for (; j < events.length; j++) {
          const p = events[j]!;
          const pop = popOf(p);
          if (!pop) break;
          step.pops.push(pop);
        }
        i = j - 1;
        push(
          step,
          cloneScene(scene),
          timing.pop,
          step.pops.map((p) => p.id),
        );
        break;
      }
      case 'missionPaid': {
        const after = cloneScene(scene);
        const step = blank('float', 'missionPaid', scene);
        for (const p of e.payouts)
          if (p.amount) step.floats.push({ id: p.contestantId, delta: p.amount });
        applyFloats(after, step.floats);
        const length = step.floats.length ? floatLength(step.floats.length) : 0;
        push(
          step,
          after,
          length,
          step.floats.map((f) => f.id),
        );
        break;
      }
      case 'duelResolved': {
        const after = cloneScene(scene);
        const step = blank('float', 'duelResolved', scene);
        if (e.winnerId && e.amount) {
          const loser = e.winnerId === e.challengerId ? e.targetId : e.challengerId;
          step.floats.push({ id: e.winnerId, delta: e.amount }, { id: loser, delta: -e.amount });
        }
        applyFloats(after, step.floats);
        push(
          step,
          after,
          step.floats.length ? timing.float : 0,
          step.floats.map((f) => f.id),
        );
        break;
      }
      default:
        push(blank('quiet', e.type, scene), cloneScene(scene), 0, []);
    }
  }
  return { steps, scene };
}
