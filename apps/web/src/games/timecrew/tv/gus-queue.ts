/**
 * GUS's pacing: one line at a time, at most two waiting, and stale ones dropped, as Cambio's herald
 * does. A line starts only while no loud effect has the spotlight, and claims the spotlight's quiet
 * until it ends. The caption is always the line being said (or that would be said, when muted);
 * a dropped line is never shown.
 */
import type { SpokenLine } from './gus-lines';
import type { Spotlight } from './spotlight';

export const MAX_WAITING = 2;
/** A line still waiting after this long is about something that has moved on. */
export const STALE_MS = 4000;

/** How long a line stays up: about the time it takes to say. */
export const lineMs = (text: string): number => 1200 + text.length * 55;

interface Waiting extends SpokenLine {
  at: number;
}

export interface Current extends SpokenLine {
  until: number;
}

export class GusQueue {
  private waiting: Waiting[] = [];
  private current: Current | null = null;

  constructor(
    private readonly slot: Spotlight,
    private readonly sayAloud: (text: string) => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  /** Queues a line; the oldest waiting one goes when more than two wait. */
  push(line: SpokenLine): void {
    this.waiting.push({ ...line, at: this.now() });
    if (this.waiting.length > MAX_WAITING) this.waiting = this.waiting.slice(-MAX_WAITING);
    this.advance();
  }

  /** Lines waiting to be said, oldest first. */
  pending(): readonly SpokenLine[] {
    return this.waiting;
  }

  /** The line on screen and in GUS's mouth, or null. */
  showing(): Current | null {
    return this.current;
  }

  /** Ends a finished line and starts the next fresh one when the spotlight is free. */
  advance(): boolean {
    const t = this.now();
    let changed = false;
    if (this.current && t >= this.current.until) {
      this.current = null;
      changed = true;
    }
    this.waiting = this.waiting.filter((w) => t - w.at <= STALE_MS);
    if (!this.current && this.waiting.length > 0 && !this.slot.busy()) {
      const next = this.waiting.shift()!;
      const until = t + lineMs(next.text);
      this.current = { text: next.text, mood: next.mood, until };
      this.slot.talkingUntil = until;
      this.sayAloud(next.text);
      changed = true;
    }
    return changed;
  }

  reset(): void {
    this.waiting = [];
    this.current = null;
  }
}
