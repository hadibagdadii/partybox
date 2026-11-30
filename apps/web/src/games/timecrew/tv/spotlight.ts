/**
 * One loud effect at a time on the TV: stamps, the star burst, the drumroll, the reboot flash.
 * Effects ask for the slot and wait their turn; GUS waits for the slot to be free before he speaks,
 * and the slot waits for GUS to finish his line, so he never talks over a reveal.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

interface Effect {
  key: string;
  ms: number;
}

export class Spotlight {
  private queue: Effect[] = [];
  private current: (Effect & { until: number }) | null = null;
  private listeners = new Set<() => void>();
  /** Set by GUS's queue: the slot doesn't start an effect while he talks. */
  talkingUntil = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  /** The effect playing now, if any. */
  playing = (): string | null => this.current?.key ?? null;

  busy(): boolean {
    this.advance();
    return this.current !== null;
  }

  /** Queues an effect once; a key already queued or playing is ignored. */
  request(key: string, ms: number): void {
    if (this.current?.key === key || this.queue.some((e) => e.key === key)) return;
    this.queue.push({ key, ms });
    this.advance();
  }

  /** Ends finished effects and starts the next one when GUS is quiet. Call on a timer. */
  advance(): void {
    const t = this.now();
    let changed = false;
    if (this.current && t >= this.current.until) {
      this.current = null;
      changed = true;
    }
    if (!this.current && this.queue.length > 0 && t >= this.talkingUntil) {
      const next = this.queue.shift()!;
      this.current = { ...next, until: t + next.ms };
      changed = true;
    }
    if (changed) this.listeners.forEach((l) => l());
  }

  reset(): void {
    this.queue = [];
    this.current = null;
    this.talkingUntil = 0;
    this.listeners.forEach((l) => l());
  }
}

export const spotlight = new Spotlight();

/** Keeps the slot moving while the TV is up. */
export function useSpotlightClock(slot: Spotlight = spotlight): void {
  useEffect(() => {
    const timer = setInterval(() => slot.advance(), 100);
    return () => clearInterval(timer);
  }, [slot]);
}

/** Asks for the slot while `active`, and says whether this effect is the one playing. */
export function useLoudEffect(
  key: string | null,
  ms: number,
  slot: Spotlight = spotlight,
): boolean {
  const playing = useSyncExternalStore(slot.subscribe, slot.playing, slot.playing);
  const [asked, setAsked] = useState<string | null>(null);
  useEffect(() => {
    if (!key || asked === key) return;
    setAsked(key);
    slot.request(key, ms);
  }, [key, ms, asked, slot]);
  return key !== null && playing === key;
}

/** Whether this effect has had its turn: shown once it started, and kept after it ends. */
export function useHadTurn(key: string | null, slot: Spotlight = spotlight): boolean {
  const playing = useSyncExternalStore(slot.subscribe, slot.playing, slot.playing);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (key && playing === key) setDone(key);
  }, [key, playing]);
  return key !== null && (playing === key || done === key);
}
