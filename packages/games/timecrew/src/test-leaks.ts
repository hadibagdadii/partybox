/**
 * Finds secrets on screens. It makes copies of a state that differ only in things somebody must not
 * know yet; every screen that must not know must look exactly the same for the copy.
 */
import type { Rng } from '@partybox/shared';
import { spaceAt } from './board.js';
import { ITEM_IDS } from './ids.js';
import type { TimecrewModule } from './index.js';
import type { BrainState } from './missions/brain.js';
import type { CreativeState } from './missions/creative.js';
import type { FakeState } from './missions/fakeHistory.js';
import type { ActiveMission, TimecrewState } from './state.js';

export interface Change {
  label: string;
  state: TimecrewState;
  /** Players whose own phone may differ. Null: only the TV is checked. */
  except: string[] | null;
}

/** `part` is the one piece of state the change touches. */
type Add = (
  part: keyof TimecrewState,
  label: string,
  except: string[] | null,
  change: (d: TimecrewState) => void,
) => void;

const pick = <T>(rng: Rng, items: readonly T[]): T => items[rng.int(items.length)] as T;

/** The same shape of solution with different contents. */
function scrambled(value: unknown, rng: Rng): unknown {
  if (Array.isArray(value)) {
    return [...value].reverse().map((v) => scrambled(v, rng));
  }
  if (typeof value === 'number') return value + 1 + rng.int(500);
  if (typeof value === 'string') return `${value}x`;
  return Object.fromEntries(
    Object.entries(value as object).map(([k, v]) => [k, scrambled(v, rng)]),
  );
}

function brainSecrets(data: BrainState, add: Add, rng: Rng): void {
  if (data.stage !== 'answer') return;
  add('mission', 'correct answer', [], (d) => {
    const m = d.mission!.data as BrainState;
    m.solution = scrambled(m.solution, rng);
  });
  add('mission', 'private answers', null, (d) => {
    const m = d.mission!.data as BrainState;
    for (const r of m.responses) r.value = scrambled(r.value, rng);
  });
}

function fakeSecrets(data: FakeState, d0: TimecrewState, add: Add, rng: Rng): void {
  if (data.stage === 'reveal' || data.stage === 'done') return;
  const of = (d: TimecrewState) => d.mission!.data as FakeState;
  add('mission', "Fake History's truth", [], (d) => (of(d).truth = 'something else entirely'));
  if (data.stage === 'pick') {
    // Moving the mark to a fake must change nothing anywhere.
    const fake = data.options.find((o) => !o.truth && !o.hidden);
    if (fake) {
      add('mission', 'which option is true', [], (d) => {
        for (const o of of(d).options) o.truth = o.id === fake.id;
      });
    }
    add('mission', 'authorship', null, (d) => {
      const options = of(d).options;
      const ids = options.map((o) => o.entrantIds);
      options.forEach((o, i) => (o.entrantIds = ids[(i + 1) % ids.length]!));
    });
    add('mission', 'guesses', null, (d) => {
      for (const voter of of(d).voters) {
        of(d).guesses[voter.playerId] = pick(rng, of(d).options).id;
      }
    });
  } else {
    add(
      'mission',
      'unshown text',
      d0.players.map((p) => p.id),
      (d) => {
        for (const answer of of(d).answers) if (answer.text) answer.text = 'changed';
      },
    );
  }
}

function creativeSecrets(m: CreativeState, add: Add, rng: Rng): void {
  if (m.stage === 'reveal' || m.stage === 'done') return;
  const of = (d: TimecrewState) => d.mission!.data as CreativeState;
  const live = m.answers.filter((a) => !a.hidden && a.text !== '');
  const a = live.length > 0 ? pick(rng, live) : undefined;
  const others = live.filter((b) => a && b.entrantId !== a.entrantId);
  if (a && others.length > 0) {
    const b = pick(rng, others);
    add('mission', 'authorship', null, (d) => {
      const data = of(d);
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
    add('mission', 'unshown text', null, (d) => {
      for (const answer of of(d).answers) if (answer.text) answer.text = 'changed';
    });
  }
  add('mission', 'votes', null, (d) => {
    const data = of(d);
    for (const voter of data.voters) {
      data.votes[voter.playerId] = data.answers.length > 0 ? [pick(rng, data.answers).id] : [];
    }
    for (const id of Object.keys(data.picks)) data.picks[id] = pick(rng, data.answers).id;
  });
}

/** Copies of `s` that differ only in one secret each; `except` lists phones allowed to differ. */
export function changes(s: TimecrewState, rng: Rng): Change[] {
  const out: Change[] = [];
  // Copying only that piece, not the whole game, keeps thousands of games quick.
  const add: Add = (part, label, except, change) => {
    const state = { ...s, [part]: JSON.parse(JSON.stringify(s[part])) as unknown };
    change(state);
    out.push({ label, except, state });
  };

  const mission: ActiveMission | null = s.mission;
  if (mission) {
    const data = mission.data as BrainState & FakeState & CreativeState;
    if ('solution' in data) brainSecrets(data, add, rng);
    else if ('truth' in data) fakeSecrets(data, s, add, rng);
    else creativeSecrets(data, add, rng);
  }
  if (s.phase === 'duelWrite') {
    // Nobody but its writer may see a duel answer while the duels are still writing.
    const writers = s.duelMissions.flatMap((m) =>
      (m.data as CreativeState).answers.map((a) => a.playerId),
    );
    add('duelMissions', 'duel answers', writers, (d) => {
      for (const m of d.duelMissions) {
        for (const answer of (m.data as CreativeState).answers) {
          if (answer.text) answer.text = 'changed';
        }
      }
    });
  }

  if (s.phase === 'roll' || s.phase === 'boost') {
    add('movers', 'rolls', null, (d) => {
      for (const mover of d.movers) if (mover.value !== null) mover.value = 1 + rng.int(8);
    });
  }
  if (s.phase === 'forks') {
    add('movers', 'path choices', null, (d) => {
      for (const mover of d.movers) {
        if (mover.choice === null) continue;
        const c = d.contestants.find((x) => x.id === mover.contestantId)!;
        mover.choice = pick(rng, spaceAt(c.spaceId).next);
      }
    });
  }
  if (s.phase === 'choices') {
    add('choices', 'shop and duel choices', null, (d) => {
      for (const choice of d.choices) {
        if (!choice.done) continue;
        choice.item = choice.kind === 'shop' ? pick(rng, ITEM_IDS) : null;
        choice.targetId = choice.kind === 'duel' ? pick(rng, d.contestants).id : null;
      }
    });
  }
  // In the boost and repair stages the waiting list shows who holds something playable.
  if (s.phase !== 'boost' && s.phase !== 'repair') {
    add('contestants', 'item identities', null, (d) => {
      for (const c of d.contestants) c.items = c.items.map(() => pick(rng, ITEM_IDS));
    });
  }
  if (s.audit && s.audit.revealed < s.audit.awards.length) {
    add('audit', 'unrevealed awards', null, (d) => {
      const audit = d.audit!;
      for (let i = audit.revealed; i < audit.awards.length; i++) {
        audit.awards[i] = { id: 'ghostWriter', winnerIds: [pick(rng, d.contestants).id] };
      }
    });
  }
  return out;
}

/**
 * The first secret a screen gives away, or null. Correct answers must stay off phones too; those
 * are checked on one phone, or on all of them with `everyPhone`.
 */
export function findLeak(
  module: TimecrewModule,
  s: TimecrewState,
  rng: Rng,
  everyPhone = true,
): string | null {
  const tv = JSON.stringify(module.getHostView(s));
  for (const change of changes(s, rng)) {
    if (JSON.stringify(module.getHostView(change.state)) !== tv) {
      return `the TV leaks ${change.label}`;
    }
    if (!change.except) continue;
    const phones = s.players.filter((p) => !change.except!.includes(p.id));
    const checked = everyPhone || phones.length === 0 ? phones : [pick(rng, phones)];
    for (const { id } of checked) {
      const before = JSON.stringify(module.getPlayerView(s, id));
      if (JSON.stringify(module.getPlayerView(change.state, id)) !== before) {
        return `a phone leaks ${change.label}`;
      }
    }
  }
  return null;
}
