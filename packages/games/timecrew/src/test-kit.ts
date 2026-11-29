/** Drives a game that only ever plays one mini game, for that mini game's tests. */
import { ROOM_ACTOR, type Answer, type TimecrewAction } from './actions.js';
import { createTimecrewModule, type TimecrewModule } from './index.js';
import { showdownDuel } from './missions/index.js';
import type { AnyMission } from './missions/types.js';
import type { TimecrewOptions } from './options.js';
import { starterPrompts } from './prompts/index.js';
import type { Prompt } from './prompts/types.js';
import type { TimecrewState } from './state.js';
import { act, attempt, edit, eventsOf, newGame, timeout, until } from './test-helpers.js';

export class Table {
  constructor(
    readonly module: TimecrewModule,
    public s: TimecrewState,
  ) {}

  /** The mission's own state. */
  data<T>(): T {
    return this.s.mission!.data as T;
  }

  tv() {
    return this.module.getHostView(this.s).mission!.view;
  }

  phone(playerId: string) {
    return this.module.getPlayerView(this.s, playerId);
  }

  /** Everything every screen is showing. */
  screens(): string {
    const phones = this.s.players.map((p) => this.phone(p.id));
    return JSON.stringify([this.module.getHostView(this.s), ...phones]);
  }

  waiting(): string[] {
    return this.module.waitingOn!(this.s);
  }

  send(playerId: string, action: TimecrewAction): void {
    this.s = act(this.s, playerId, action, 99, this.module);
  }

  /** The error message for an action, or `ok`. Changes nothing. */
  errorOf(playerId: string, action: TimecrewAction): string {
    const result = attempt(this.s, playerId, action, 99, this.module);
    return result.ok ? 'ok' : result.error.message;
  }

  submit(playerId: string, answer: Answer): void {
    this.send(playerId, { type: 'submit', answer });
  }

  write(playerId: string, text: string): void {
    this.submit(playerId, { kind: 'text', text });
  }

  vote(playerId: string, answerIds: string[], final = true): void {
    this.send(playerId, { type: 'vote', answerIds, final });
  }

  hide(answerId: string): void {
    this.send(ROOM_ACTOR, { type: 'hideAnswer', answerId });
  }

  /** Lets the running timer run out. */
  expire(): void {
    this.s = timeout(this.s, 99, this.module);
  }

  /** Times the mission out to its payouts. */
  finish(): void {
    for (let i = 0; this.s.phase === 'mission'; i++) {
      if (i > 20) throw new Error('mission never finished');
      this.expire();
    }
  }

  /** What each contestant was paid, in seating order. */
  paid(): number[] {
    const { payouts } = eventsOf(this.s, 'missionPaid')[0]!;
    return this.s.contestants.map((c) => payouts.find((p) => p.contestantId === c.id)!.amount);
  }
}

/** A table at the start of `mission`, with empty purses and no duels queued. */
export function atRealMission(
  mission: AnyMission,
  count: number,
  options: Partial<TimecrewOptions> = {},
  prompts: readonly Prompt[] = starterPrompts,
): Table {
  const module = createTimecrewModule({ missions: [mission], duel: showdownDuel, prompts });
  const s = edit(until(newGame(count, options, 1, module), 'mission', module), (d) => {
    for (const c of d.contestants) {
      c.chronons = 0;
      c.items = [];
      c.doubleDown = false;
    }
    d.payoutMultiplier = 1;
    d.duels = [];
    d.reached = [];
  });
  return new Table(module, s);
}

/** A list of `n` numbers: the ones given, then `rest`. */
export const padded = (first: number[], n: number, rest: number): number[] =>
  Array.from({ length: n }, (_, i) => first[i] ?? rest);
