import { createRng, type Rng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR, actionSchema, type TimecrewAction } from './actions.js';
import { spaceAt } from './board.js';
import { ITEM_IDS, ROUND_CHOICES, TONES } from './ids.js';
import type { CreativeState } from './missions/creative.js';
import { MAX_ITEMS } from './rules.js';
import type { TimecrewState } from './state.js';
import { edit, mixedGame as game, seats, type BrainState } from './test-helpers.js';

/** 200 games by default; `PROPERTY_RUNS=1000 pnpm test` (or `pnpm test:full`) for more. */
const RUNS = Number(process.env.PROPERTY_RUNS ?? 200);
const STEP_CAP = 20_000;

/** Plain checks rather than `expect` in the hot loop keep thousands of games fast. */
function check(ok: boolean, seed: number, what: string): void {
  if (!ok) throw new Error(`seed ${seed}: ${what}`);
}

const pick = <T>(rng: Rng, items: readonly T[]): T => items[rng.int(items.length)] as T;
const creativeData = (s: TimecrewState) => s.mission!.data as CreativeState;
const brainData = (s: TimecrewState) => s.mission!.data as BrainState;

/**
 * Copies of the state that differ only in things the TV must not know yet. The host view of each
 * must be identical to the real one, so no field, list or count can give them away.
 */
function secretsChanged(s: TimecrewState, rng: Rng): [string, TimecrewState][] {
  const out: [string, TimecrewState][] = [];
  const add = (label: string, change: (d: TimecrewState) => void) =>
    out.push([label, edit(s, change)]);

  if (s.mission?.moduleId === 'estimateFixture') {
    if (brainData(s).stage === 'answer') {
      add('correct answer', (d) => (brainData(d).secret += 1 + rng.int(500)));
      add('guesses', (d) => {
        const guesses = brainData(d).guesses;
        for (const id of Object.keys(guesses)) guesses[id] = rng.int(2000);
      });
    }
  } else if (s.mission) {
    const m = creativeData(s);
    if (m.stage === 'reveal' || m.stage === 'done') return out;
    const live = m.answers.filter((a) => !a.hidden && a.text !== '');
    const a = live.length > 0 ? pick(rng, live) : undefined;
    const others = live.filter((b) => a && b.entrantId !== a.entrantId);
    if (a && others.length > 0) {
      const b = pick(rng, others);
      add('authorship', (d) => {
        const data = creativeData(d);
        const x = data.answers.find((v) => v.id === a.id)!;
        const y = data.answers.find((v) => v.id === b.id)!;
        [x.entrantId, y.entrantId] = [y.entrantId, x.entrantId];
        [x.playerId, y.playerId] = [y.playerId, x.playerId];
        const swap = (id: string) => (id === a.id ? b.id : id === b.id ? a.id : id);
        for (const key of Object.keys(data.entries)) data.entries[key] = swap(data.entries[key]!);
        for (const key of Object.keys(data.picks)) data.picks[key] = swap(data.picks[key]!);
      });
    }
    if (m.stage === 'write' || m.stage === 'crewPick') {
      add('unshown text', (d) => {
        for (const answer of creativeData(d).answers) if (answer.text) answer.text = 'changed';
      });
    }
    add('votes', (d) => {
      const data = creativeData(d);
      for (const voter of data.voters) {
        data.votes[voter.playerId] = data.answers.length > 0 ? [pick(rng, data.answers).id] : [];
      }
      for (const id of Object.keys(data.picks)) data.picks[id] = pick(rng, data.answers).id;
    });
  }

  if (s.phase === 'roll' || s.phase === 'boost') {
    add('rolls', (d) => {
      for (const mover of d.movers) if (mover.value !== null) mover.value = 1 + rng.int(8);
    });
  }
  if (s.phase === 'forks') {
    add('path choices', (d) => {
      for (const mover of d.movers) {
        if (mover.choice === null) continue;
        const c = d.contestants.find((x) => x.id === mover.contestantId)!;
        mover.choice = pick(rng, spaceAt(c.spaceId).next);
      }
    });
  }
  if (s.phase === 'choices') {
    add('shop and duel choices', (d) => {
      for (const choice of d.choices) {
        if (!choice.done) continue;
        choice.item = choice.kind === 'shop' ? pick(rng, ITEM_IDS) : null;
        choice.targetId = choice.kind === 'duel' ? pick(rng, d.contestants).id : null;
      }
    });
  }
  // In the boost and repair stages the waiting list shows who holds something playable.
  if (s.phase !== 'boost' && s.phase !== 'repair') {
    add('item identities', (d) => {
      for (const c of d.contestants) c.items = c.items.map(() => pick(rng, ITEM_IDS));
    });
  }
  if (s.audit && s.audit.revealed < s.audit.awards.length) {
    add('unrevealed awards', (d) => {
      const audit = d.audit!;
      for (let i = audit.revealed; i < audit.awards.length; i++) {
        audit.awards[i] = { id: 'ghostWriter', winnerIds: [pick(rng, d.contestants).id] };
      }
    });
  }
  return out;
}

const SECRET_ACTIONS = new Set(['submit', 'crewPick', 'vote', 'buy', 'challenge', 'chooseFork']);

interface Seen {
  [key: string]: number;
}

function playRandomGame(seed: number, seen: Seen): TimecrewState {
  const picker = createRng(seed * 7919 + 17);
  const count = 3 + picker.int(18);
  const tone = pick(picker, TONES);
  const options = game.optionsSchema!.parse({
    rounds: pick(picker, ROUND_CHOICES),
    mode: picker.int(2) ? 'crews' : 'solo',
    tone,
    adultsConfirmed: tone === 'spicy',
  });
  const idle = seed % 10 === 0;
  const engineRng = createRng(seed);
  let s = game.createInitialState(seats(count), engineRng, options);
  let clock = 0;
  let bought = 0;
  let awarded = 0;
  let written = 0;
  const note = (key: string) => (seen[key] = (seen[key] ?? 0) + 1);
  note(s.mode);
  note(count >= 9 ? 'big table' : 'small table');

  const send = (playerId: string, action: TimecrewAction): void => {
    const result = game.reduce(s, { playerId, action }, engineRng);
    if (!result.ok) {
      throw new Error(`seed ${seed}: ${JSON.stringify(action)} ${result.error.message}`);
    }
    // A private choice must not announce itself unless it moved the game on.
    if (SECRET_ACTIONS.has(action.type) && result.state.timer.seq === s.timer.seq) {
      check(result.events.length === 0, seed, `${action.type} emitted an event`);
    }
    s = result.state;
    for (const e of result.events) {
      note(e.type);
      if (e.type === 'tokenBought') bought += 1;
      if (e.type === 'award') awarded += e.award.winnerIds.length;
      if (e.type === 'paradox') note(e.event);
      if (e.type === 'itemUsed') note(e.item);
      if (e.type === 'boosted') e.items.forEach(note);
      if (e.type === 'batch') for (const r of e.results) if (r.card) note(r.card);
    }
  };

  /** Lets the running timer expire. */
  const expire = (): void => {
    send(ROOM_ACTOR, { type: 'tick', now: clock });
    clock = s.timer.deadline ?? clock;
    if (!game.isOver(s)) send(ROOM_ACTOR, { type: 'tick', now: clock });
  };

  for (let step = 0; step < STEP_CAP && !game.isOver(s); step++) {
    note(`phase:${s.phase}`);
    if (s.mission?.moduleId === 'placeholder') note(`stage:${creativeData(s).stage}`);

    const host = JSON.stringify(game.getHostView(s));
    for (const [label, other] of secretsChanged(s, picker)) {
      check(JSON.stringify(game.getHostView(other)) === host, seed, `host view leaks ${label}`);
    }

    const waiting = game.waitingOn!(s);
    for (const id of step % 10 === 0 ? waiting : waiting.slice(0, 1)) {
      check(game.legalActions!(s, id).length > 0, seed, `${id} is waited on but cannot act`);
    }
    check(s.timer.durationMs > 0, seed, `no timer in ${s.phase}`);

    const mission = s.mission;
    if (!idle && mission?.moduleId !== 'estimateFixture' && mission && picker.next() < 0.03) {
      const hideable = creativeData(s).answers.filter((a) => !a.hidden);
      if (creativeData(s).stage !== 'done' && hideable.length > 0) {
        send(ROOM_ACTOR, { type: 'hideAnswer', answerId: pick(picker, hideable).id });
        note('hidden');
        continue;
      }
    }

    if (idle || waiting.length === 0 || picker.next() < 0.04) {
      expire();
    } else {
      const playerId = pick(picker, waiting);
      let action = pick(picker, game.legalActions!(s, playerId));
      if (action.type === 'submit') {
        const answer =
          action.answer.kind === 'number'
            ? { kind: 'number' as const, value: picker.int(2000) }
            : {
                kind: 'text' as const,
                text: picker.next() < 0.1 ? '' : `answer-${(written += 1)}`,
              };
        action = { type: 'submit', answer };
      }
      send(playerId, actionSchema.parse(action));
    }

    for (const c of s.contestants) {
      check(Number.isInteger(c.chronons) && c.chronons >= 0, seed, `${c.id} has ${c.chronons}`);
      check(c.items.length <= MAX_ITEMS, seed, `${c.id} holds ${c.items.length} items`);
    }
    const tokens = s.contestants.reduce((n, c) => n + c.tokens, 0);
    check(tokens === bought + awarded, seed, `${tokens} tokens, ${bought} + ${awarded} given`);
  }
  return s;
}

describe('random games', () => {
  it(`${RUNS} seeded games all finish with a winner and keep every secret`, () => {
    const seen: Seen = {};
    for (let seed = 1; seed <= RUNS; seed++) {
      const s = playRandomGame(seed, seen);
      expect(game.isOver(s), `seed ${seed} did not finish`).toBe(true);
      expect(s.winners!.length, `seed ${seed} has no winner`).toBeGreaterThan(0);
    }
    // The random games really exercised the rules.
    const wanted = [
      'solo',
      'crews',
      'big table',
      'small table',
      'phase:forks',
      'phase:boost',
      'phase:choices',
      'phase:duel',
      'phase:audit',
      'stage:crewPick',
      'stage:ballot',
      'stage:stars',
      'hidden',
      'tokenBought',
      'duelResolved',
      'frozenSkip',
      'award',
      'swapEras',
      'doublePrices',
      'doublePayouts',
      'freeItems',
      'rewind',
      'fastForward',
      'freezeRay',
      'pickpocket',
      'butterflyNet',
      'doubleDown',
      'payday',
      'butterfingers',
    ];
    expect(wanted.filter((key) => !seen[key])).toEqual([]);
  }, 600_000);
});
