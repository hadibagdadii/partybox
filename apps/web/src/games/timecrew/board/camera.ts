/**
 * The TV camera: a single transform on the whole board. It only ever leaves the full-board view
 * for a single-focus moment, and every path back ends at identity.
 */
import { timing } from '../tokens';
import type { BoardLayout } from './layout';
import type { BoardStep } from './steps';

export interface CameraPose {
  x: number;
  y: number;
  scale: number;
}

export const IDENTITY: CameraPose = { x: 0, y: 0, scale: 1 };

export const isIdentity = (c: CameraPose) => c.x === 0 && c.y === 0 && c.scale === 1;

/** Frames the focused spaces, zoomed at most `cameraMaxZoom`, never showing past the board. */
export function framing(layout: BoardLayout, spaceIds: readonly string[]): CameraPose {
  const spots = spaceIds.map((id) => layout.byId.get(id)).filter((s) => !!s);
  if (!spots.length) return IDENTITY;
  const pad = layout.pitch * 2.5;
  const x0 = Math.min(...spots.map((s) => s.x)) - pad;
  const x1 = Math.max(...spots.map((s) => s.x)) + pad;
  const y0 = Math.min(...spots.map((s) => s.y)) - pad;
  const y1 = Math.max(...spots.map((s) => s.y)) + pad;
  const { width: W, height: H } = layout;
  const scale = Math.min(timing.cameraMaxZoom, W / (x1 - x0), H / (y1 - y0));
  if (scale <= 1.02) return IDENTITY;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // Transform origin is the top left: screen = scale * p + t. Keep the board covering the screen.
  const clamp = (v: number, lo: number) => Math.min(0, Math.max(lo, v));
  return {
    scale,
    x: clamp(W / 2 - scale * cx, W - scale * W),
    y: clamp(H / 2 - scale * cy, H - scale * H),
  };
}

export interface CameraMove {
  /** Poses through the step, always ending at identity. */
  poses: CameraPose[];
  times: number[];
  /** Ms. */
  duration: number;
}

/**
 * The camera for a playing step, or null to stay on the full board. Skipped under reduced motion,
 * while the queue is catching up on a backlog, and for any step without a single focus.
 */
export function cameraFor(
  layout: BoardLayout,
  step: BoardStep | null,
  opts: { reduced: boolean; compressing: boolean; length: number },
): CameraMove | null {
  if (!step?.focus || opts.reduced || opts.compressing) return null;
  const target = framing(layout, step.focus);
  if (isIdentity(target)) return null;
  const length = Math.max(opts.length, timing.cameraIn + timing.cameraOut);
  const inAt = timing.cameraIn / length;
  const outAt = 1 - timing.cameraOut / length;
  return {
    poses: [IDENTITY, target, target, IDENTITY],
    times: [0, inAt, Math.max(inAt, outAt), 1],
    duration: length,
  };
}
