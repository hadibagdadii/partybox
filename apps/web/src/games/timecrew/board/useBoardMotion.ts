import type { TimecrewHostView } from '@partybox/timecrew/client';
import { useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { MotionQueue, type Highlight, type Playing } from '../../../lib/motion-queue';
import { timing } from '../tokens';
import { cursorAt, eventsSince, type LogCursor } from './cursor';
import { sceneFromView, type BoardScene } from './scene';
import { stepsFor, type BoardStep } from './steps';

export type BoardQueue = MotionQueue<BoardScene, BoardStep>;

export interface BoardFrame {
  /** What to draw: the playing step's end state, or the real state when idle. */
  scene: BoardScene;
  playing: Playing<BoardStep> | null;
  highlight: Highlight | null;
  reduced: boolean;
  /** The queue is catching up: the camera stays on the full board. */
  compressing: boolean;
  timeScale: number;
  backlog: number;
  collapsed: number;
  idle: boolean;
}

export interface BoardMotionOptions {
  /** Overrides prefers-reduced-motion (the gallery's toggle). */
  reduced?: boolean;
  timeScale?: number;
  now?: () => number;
}

const clock = () => performance.now();

export const createBoardQueue = (
  scene: BoardScene,
  opts: { now: () => number; reduced?: boolean; timeScale?: number },
): BoardQueue => new MotionQueue<BoardScene, BoardStep>(scene, { ...opts, timing });

/**
 * Feeds a queue from successive host views. Pure apart from the queue, so tests drive it with a
 * fake clock: the first view is the baseline, and later views add the steps for their new events.
 */
export class BoardFeed {
  readonly queue: BoardQueue;
  private cursor: LogCursor;
  private tail: BoardScene;

  constructor(
    view: TimecrewHostView,
    opts: { now: () => number; reduced?: boolean; timeScale?: number },
  ) {
    const scene = sceneFromView(view);
    this.queue = createBoardQueue(scene, opts);
    this.cursor = cursorAt(view.log);
    this.tail = scene;
  }

  /** Returns true if new steps were queued. */
  see(view: TimecrewHostView): boolean {
    const truth = sceneFromView(view);
    const { events, cursor } = eventsSince(this.cursor, view.log);
    this.cursor = cursor;
    if (!events.length) {
      if (this.queue.idle) this.queue.reset(truth);
      this.tail = truth;
      return false;
    }
    const { steps } = stepsFor(this.tail, events, truth);
    // The real state is authoritative: later events build on it, not on our model of it.
    this.tail = truth;
    this.queue.push(steps, truth);
    return true;
  }
}

/**
 * Drives board motion from the host view's public log. Re-renders only when a step starts or
 * ends; the frames in between belong to Motion.
 */
export function useBoardMotion(view: TimecrewHostView, opts: BoardMotionOptions = {}): BoardFrame {
  const prefersReduced = useReducedMotion() ?? false;
  const reduced = opts.reduced ?? prefersReduced;
  const timeScale = opts.timeScale ?? 1;
  const now = opts.now ?? clock;

  const feed = useRef<BoardFeed | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  if (!feed.current) feed.current = new BoardFeed(view, { now, reduced, timeScale });
  const f = feed.current;
  const q = f.queue;
  q.reduced = reduced;
  q.timeScale = timeScale;

  useLayoutEffect(() => {
    if (f.see(view)) rerender();
  }, [view, f]);

  useEffect(() => {
    const wait = q.nextWakeIn();
    if (wait === null) return;
    const t = setTimeout(() => {
      q.tick();
      rerender();
    }, wait);
    return () => clearTimeout(t);
  });

  return {
    scene: q.scene,
    playing: q.current,
    highlight: q.highlight,
    reduced,
    compressing: q.compressing,
    timeScale,
    backlog: q.backlog(),
    collapsed: q.collapsed,
    idle: q.idle,
  };
}
