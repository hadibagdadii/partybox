/**
 * Turns a step into per-pawn keyframes on a given layout. Pure, so the tests can check that every
 * pawn lands exactly on its slot in the real state's fan.
 */
import { timing } from '../tokens';
import { boardLayout, PAWN_FILL, pawnPoses, type BoardLayout, type PawnPose } from './layout';
import type { BoardScene } from './scene';
import type { BoardStep } from './steps';

export interface PawnTrack {
  x: number[];
  y: number[];
  /** Relative to the layout's lone-pawn size. */
  scale: number[];
  /** Keyframe times, 0 to 1 of the step. */
  times: number[];
  /** Hop arc and squash, on an inner element, when the pawn walks. */
  hop: { y: number[]; scaleY: number[]; times: number[] } | null;
  /** Spinning into a wormhole: rotate keyframes in degrees. */
  spin: number[] | null;
}

const spaceMap = (scene: BoardScene) => new Map(Object.entries(scene.spaces));

export function posesOf(layout: BoardLayout, scene: BoardScene): Map<string, PawnPose> {
  return pawnPoses(layout, spaceMap(scene), scene.order);
}

/** Who stands where after `t` beats of a hop step. */
function spacesAtBeat(step: BoardStep, t: number): Map<string, string> {
  const map = spaceMap(step.before);
  for (const [id, path] of Object.entries(step.hops))
    map.set(id, path[Math.min(t, path.length - 1)]!);
  return map;
}

/** Keyframes for every pawn that moves or shifts in its crowd during the step. */
export function pawnTracks(layout: BoardLayout, step: BoardStep): Map<string, PawnTrack> {
  const order = step.after.order;
  const beats = Math.max(0, ...Object.values(step.hops).map((p) => p.length - 1));
  const frames: Map<string, PawnPose>[] = [];
  if (beats > 0) {
    for (let t = 0; t <= beats; t++) frames.push(pawnPoses(layout, spacesAtBeat(step, t), order));
  } else {
    frames.push(posesOf(layout, step.before));
  }
  // The last frame is always the real fan for the step's end state.
  frames.push(posesOf(layout, step.after));

  const hopShare = beats > 0 && step.duration > 0 ? 1 - settleShare(step) : 1;
  const warps = new Map(step.warps.map((w) => [w.id, w]));
  const tracks = new Map<string, PawnTrack>();
  for (const id of order) {
    const poses = frames.map((f) => f.get(id)).filter((p): p is PawnPose => !!p);
    if (poses.length < 2) continue;
    const first = poses[0]!;
    const last = poses.at(-1)!;
    const scaleOf = (p: PawnPose) => p.size / (layout.pawn * PAWN_FILL);

    if (warps.has(id)) {
      tracks.set(id, {
        x: [first.x, first.x, last.x, last.x],
        y: [first.y, first.y, last.y, last.y],
        scale: [scaleOf(first), 0.12, 0.12, scaleOf(last)],
        times: [0, 0.42, 0.58, 1],
        hop: null,
        spin: [0, 540, 540, 1080],
      });
      continue;
    }
    const still = poses.every((p) => p.x === first.x && p.y === first.y && p.size === first.size);
    if (still) continue;

    const n = poses.length;
    // Beats share the hop part evenly; the final frame is the settle into the fan.
    const times = poses.map((_, k) => (k === n - 1 ? 1 : (k / Math.max(1, n - 2)) * hopShare));
    const path = step.hops[id];
    let hop: PawnTrack['hop'] = null;
    if (path && path.length > 1) {
      const lift = layout.pitch * 0.42;
      const y: number[] = [0];
      const scaleY: number[] = [1];
      const ht: number[] = [0];
      const walked = path.length - 1;
      for (let k = 0; k < walked; k++) {
        const a = (k / Math.max(1, n - 2)) * hopShare;
        const b = ((k + 1) / Math.max(1, n - 2)) * hopShare;
        y.push(-lift, 0);
        scaleY.push(1.06, 0.88);
        ht.push(a + (b - a) * 0.5, b);
      }
      y.push(0);
      scaleY.push(1);
      ht.push(1);
      hop = { y, scaleY, times: ht };
    }
    tracks.set(id, {
      x: poses.map((p) => p.x),
      y: poses.map((p) => p.y),
      scale: poses.map(scaleOf),
      times,
      hop,
      spin: null,
    });
  }
  return tracks;
}

/** The share of a hop step spent settling into the final fan. */
function settleShare(step: BoardStep): number {
  return Math.min(0.5, timing.hopSettle / step.duration);
}

/** Convenience for tests: the tracks on a fresh layout. */
export const tracksAt = (w: number, h: number, step: BoardStep) =>
  pawnTracks(boardLayout(w, h), step);
