/**
 * GUS on the TV: turns each view update into at most one line (gus-lines), picks its variant from
 * the room's rotation (gus-variety), paces it (gus-queue) and says it through the shared herald,
 * which stays silent until the enable tap. The caption is on whether or not he can speak.
 */
import type { GusMoodId, TimecrewHostView } from '@partybox/timecrew/client';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { herald } from '../../../lib/herald';
import { gusCue, speak, type GusCue } from './gus-lines';
import { GusQueue } from './gus-queue';
import { VariantBag } from './gus-variety';
import { spotlight as defaultSlot, type Spotlight } from './spotlight';

export interface GusShown {
  caption: string | null;
  mood: GusMoodId | null;
}

const EMPTY: GusShown = { caption: null, mood: null };

export class GusHerald {
  private bag: VariantBag;
  private queue: GusQueue;
  private last: TimecrewHostView | null = null;
  private shown: GusShown = EMPTY;
  private listeners = new Set<() => void>();

  constructor(
    private roomCode: string,
    private readonly slot: Spotlight = defaultSlot,
    sayAloud: (text: string) => void = (text) => herald.say(text),
    now?: () => number,
  ) {
    this.bag = new VariantBag(roomCode);
    this.queue = new GusQueue(slot, sayAloud, now);
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  get = (): GusShown => this.shown;

  /** A new view arrived: at most one line about it. A new game starts a fresh rotation. */
  see(view: TimecrewHostView, roomCode: string): void {
    const prev = this.last;
    const newGame = !prev || roomCode !== this.roomCode || view.round < prev.round;
    if (newGame && (prev || roomCode !== this.roomCode)) {
      this.roomCode = roomCode;
      this.bag = new VariantBag(roomCode);
      this.queue.reset();
    }
    this.last = view;
    const cue = gusCue(newGame ? null : prev, view);
    if (cue) this.say(cue, view.round);
    else this.tick();
  }

  /** Says a cue that isn't about a view update, such as the closing scene's Director line. */
  say(cue: GusCue, round: number): void {
    this.queue.push(speak(cue, this.bag, round));
    this.tick();
  }

  /** Moves the queue along; call on a timer. */
  tick(): void {
    this.queue.advance();
    const current = this.queue.showing();
    const next: GusShown = current ? { caption: current.text, mood: current.mood } : EMPTY;
    if (next.caption !== this.shown.caption || next.mood !== this.shown.mood) {
      this.shown = next;
      this.listeners.forEach((l) => l());
    }
  }
}

let shared: GusHerald | null = null;

/** The TV's one GUS. Tests make their own. */
export function gusHerald(roomCode: string): GusHerald {
  shared ??= new GusHerald(roomCode);
  return shared;
}

/** Feeds each view to GUS and returns what he is saying now, with his face for it. */
export function useGusHerald(view: TimecrewHostView, roomCode: string, gus?: GusHerald): GusShown {
  const g = gus ?? gusHerald(roomCode);
  const seen = useRef<TimecrewHostView | null>(null);
  useEffect(() => {
    if (seen.current === view) return;
    seen.current = view;
    g.see(view, roomCode);
  }, [g, view, roomCode]);
  useEffect(() => {
    const timer = setInterval(() => g.tick(), 150);
    return () => clearInterval(timer);
  }, [g]);
  return useSyncExternalStore(g.subscribe, g.get, g.get);
}

/** The enable tap: wakes speech and sounds together. GUS's next line is his first word. */
export function enableGus(): void {
  herald.enable();
}
