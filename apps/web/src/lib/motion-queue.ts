/**
 * A game-agnostic motion queue, after Cambio's (games/cambio/motion/queue.ts): steps play one at
 * a time in event order, the backlog is kept within a lag budget by speeding up and then skipping
 * the oldest steps, and an idle queue always shows the real state.
 */

export interface QueueStep<S> {
  before: S;
  after: S;
  /** Base length in ms; the queue may play it faster. */
  duration: number;
  /** Long by nature: played in full unless newer motion queues behind it. */
  long: boolean;
  /** What this step moved, for the reduced-motion highlight. */
  touched: readonly string[];
}

export interface Playing<St> {
  /** Increments for every step that starts, so views can key per-step effects. */
  id: number;
  step: St;
  start: number;
  end: number;
  /** Multiplies every time in the step: below 1 is faster. */
  rate: number;
  /** Set when a long step was told to hurry: from `at`, the rest plays `speedup` times faster. */
  rushed: { at: number; speedup: number } | null;
}

interface Pending<St> {
  step: St;
  rate: number;
}

export interface Highlight {
  key: number;
  ids: string[];
}

export interface MotionTiming {
  /** Pending time behind the current step is kept under this, in ms. */
  lagBudget: number;
  /** Sped-up steps keep at least this long. */
  minStep: number;
  /** A long step told to hurry finishes within this. */
  rushWithin: number;
}

export interface QueueOptions {
  now: () => number;
  timing: MotionTiming;
  reduced?: boolean;
  /** Slows or speeds everything (galleries' slow motion). 1 is real time. */
  timeScale?: number;
}

const isMotion = (s: QueueStep<unknown>) => s.duration > 0;

export class MotionQueue<S, St extends QueueStep<S>> {
  private queue: Pending<St>[] = [];
  private playing: Playing<St> | null = null;
  private truth: S;
  private serial = 0;
  private flash: Highlight | null = null;
  /** Steps skipped to keep up; for tests and galleries. */
  collapsed = 0;
  reduced: boolean;
  timeScale: number;
  private readonly now: () => number;
  private readonly timing: MotionTiming;

  constructor(initial: S, opts: QueueOptions) {
    this.truth = initial;
    this.now = opts.now;
    this.timing = opts.timing;
    this.reduced = opts.reduced ?? false;
    this.timeScale = opts.timeScale ?? 1;
  }

  /** Drops everything and shows `scene` as is: a refresh or a remount never replays. */
  reset(scene: S): void {
    this.queue = [];
    this.playing = null;
    this.truth = scene;
    this.flash = null;
  }

  get current(): Playing<St> | null {
    return this.playing;
  }

  get pending(): readonly Pending<St>[] {
    return this.queue;
  }

  get highlight(): Highlight | null {
    return this.flash;
  }

  get truthScene(): S {
    return this.truth;
  }

  /** What to draw now: the playing step's end state, or the real state when idle. */
  get scene(): S {
    return this.playing?.step.after ?? this.queue[0]?.step.before ?? this.truth;
  }

  get idle(): boolean {
    return !this.playing && this.queue.length === 0;
  }

  /** True while the queue is catching up: the playing or a pending step was sped up or skipped. */
  get compressing(): boolean {
    const p = this.playing;
    if (p && (p.rate < 1 || p.rushed)) return true;
    return this.queue.some((q) => q.rate < 1);
  }

  /** Pending time behind the current step, in ms. A trailing long step does not count. */
  backlog(): number {
    const last = this.lastMotionIndex();
    return this.queue.reduce((sum, p, i) => {
      if (i === last && p.step.long) return sum;
      return sum + p.step.duration * p.rate * this.timeScale;
    }, 0);
  }

  /** Adds the steps for newly seen events; `truth` is the real state after all of them. */
  push(steps: readonly St[], truth: S): void {
    this.truth = truth;
    if (this.reduced) {
      // Instant moves plus a short highlight on what changed.
      this.queue = [];
      this.playing = null;
      const touched = steps.flatMap((s) => s.touched);
      if (touched.length) this.flash = { key: ++this.serial, ids: [...new Set(touched)] };
      return;
    }
    for (const step of steps) this.queue.push({ step, rate: 1 });
    // Start the next step first: only what waits behind the current step counts as backlog.
    this.tick();
    this.compress();
    this.tick();
  }

  /** Starts whatever is due. Returns true if what to draw changed. */
  tick(): boolean {
    const t = this.now();
    let changed = false;
    if (this.playing && t >= this.playing.end) {
      this.playing = null;
      changed = true;
    }
    while (!this.playing && this.queue.length) {
      const next = this.queue.shift()!;
      changed = true;
      const length = next.step.duration * next.rate * this.timeScale;
      if (length <= 0) continue;
      this.playing = {
        id: ++this.serial,
        step: next.step,
        start: t,
        end: t + length,
        rate: next.rate,
        rushed: null,
      };
    }
    return changed;
  }

  /** Ms until the next tick has work, or null when idle. */
  nextWakeIn(): number | null {
    if (this.playing) return Math.max(0, this.playing.end - this.now());
    return this.queue.length ? 0 : null;
  }

  private lastMotionIndex(): number {
    for (let i = this.queue.length - 1; i >= 0; i--) if (isMotion(this.queue[i]!.step)) return i;
    return -1;
  }

  private compress(): void {
    const t = this.now();
    const { lagBudget, minStep, rushWithin } = this.timing;
    const behind = this.queue.some((p) => isMotion(p.step));
    const p = this.playing;
    if (p && p.step.long && behind && !p.rushed) {
      const left = p.end - t;
      const within = rushWithin * this.timeScale;
      if (left > within) {
        p.rushed = { at: t, speedup: left / within };
        p.end = t + within;
      }
    }
    const budget = lagBudget * this.timeScale;
    if (this.backlog() <= budget) return;

    // 1. Speed up pending steps, oldest first, to half length with a floor.
    const lastMotion = this.lastMotionIndex();
    for (const [i, q] of this.queue.entries()) {
      if (!isMotion(q.step) || (i === lastMotion && q.step.long)) continue;
      const base = q.step.duration;
      const fast = Math.max(base * 0.5, Math.min(base, minStep));
      q.rate = Math.min(q.rate, fast / base);
      if (this.backlog() <= budget) return;
    }

    // 2. Skip the oldest pending motion steps; the newest keeps its motion.
    const last = this.lastMotionIndex();
    for (let i = 0; i < last && this.backlog() > budget; i++) {
      const q = this.queue[i]!;
      if (!isMotion(q.step) || q.rate === 0) continue;
      q.rate = 0;
      this.collapsed += 1;
    }

    // 3. If the newest alone is still over, it plays within the budget.
    const newest = this.queue[last];
    if (newest && this.backlog() > budget) {
      newest.rate = Math.min(newest.rate, budget / (newest.step.duration * this.timeScale));
    }
  }
}
