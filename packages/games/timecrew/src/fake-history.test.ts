import { describe, expect, it } from 'vitest';
import { leaders } from './audit.js';
import { fakeHistoryMission, optionText, type FakeState } from './missions/fakeHistory.js';
import type { Prompt } from './prompts/types.js';
import { atRealMission, padded, type Table } from './test-kit.js';
import { pid } from './test-helpers.js';

const PROMPTS: Prompt[] = [
  {
    id: 'fh-test',
    game: 'fakeHistory',
    era: 'any',
    tier: 'family',
    text: 'The pharaoh kept a pet ____.',
    answer: 'the Golden Walrus',
  },
];
const TRUTH = 'The golden walrus';

const at = (n: number, mode: 'solo' | 'crews' = 'solo'): Table =>
  atRealMission(fakeHistoryMission, n, { mode }, PROMPTS);

const data = (t: Table) => t.data<FakeState>();
const listed = (t: Table) => t.tv().options as { id: string; text: string }[];
const truthId = (t: Table) => data(t).options.find((o) => o.truth)!.id;
/** The option a player's own answer is part of. */
const optionBy = (t: Table, playerId: string) => {
  const answer = data(t).answers.find((a) => a.playerId === playerId)!;
  return data(t).options.find((o) => o.answerIds.includes(answer.id))!;
};
const mine = (t: Table, playerId: string) =>
  t.phone(playerId).missionPrivate as { choices: string[]; guess: string | null };

function writeAll(t: Table, text = (id: string) => `fake ${id}`): void {
  for (const id of t.waiting()) t.write(id, text(id));
}

/** Everyone still choosing picks what `choose` says, or nothing. */
function pickAll(t: Table, choose: (id: string) => string | undefined): void {
  for (const id of t.waiting()) {
    if (data(t).stage !== 'pick') return;
    const pick = choose(id);
    t.vote(id, pick ? [pick] : []);
  }
}

describe('Fake History', () => {
  it('writes for 75 seconds, picks for 30, reveals for 10', () => {
    const t = at(3);
    expect(t.s.timer.durationMs).toBe(75_000);
    writeAll(t);
    expect(data(t).stage).toBe('pick');
    expect(t.s.timer.durationMs).toBe(30_000);
    pickAll(t, () => undefined);
    expect(data(t).stage).toBe('reveal');
    expect(t.s.timer.durationMs).toBe(10_000);
  });

  it('scores fooling and finding the truth, 3 players', () => {
    const t = at(3);
    writeAll(t);
    pickAll(t, (id) => (id === pid(1) ? truthId(t) : optionBy(t, pid(1)).id));
    t.finish();
    expect(t.paid()).toEqual([2, 10, 2]);
    expect(t.s.contestants[1]!.stats).toMatchObject({ fooled: 2, votes: 2, brain: 0 });
    expect(leaders(t.s.contestants, 'ghostWriter')).toEqual([pid(1)]);
  });

  it.each([8, 20])('lists all %i fakes and the truth, and scores them', (n) => {
    const t = at(n);
    writeAll(t);
    expect(listed(t)).toHaveLength(n + 1);
    pickAll(t, (id) => (id === pid(0) || id === pid(1) ? truthId(t) : optionBy(t, pid(0)).id));
    t.finish();
    // p0 fooled n - 2 and found it; p1 found it; nobody else scored.
    expect(t.paid()).toEqual(padded([10, 7], n, 2));
    expect(t.s.contestants[0]!.stats.fooled).toBe(n - 2);
  });

  it.each([3, 8, 20])('keeps the truth off every screen until the reveal, %i players', (n) => {
    const t = at(n);
    const hidden = () => expect(t.screens().toLowerCase()).not.toContain('golden walrus');
    hidden();
    t.write(pid(0), 'something else');
    hidden();
    writeAll(t);
    // On the list, unmarked: nothing about it differs from a fake.
    for (const option of listed(t)) expect(Object.keys(option)).toEqual(['id', 'text']);
    expect(t.screens()).not.toMatch(/"truth"/);
    pickAll(t, () => undefined);
    expect(t.tv()).toMatchObject({ truth: TRUTH });
  });

  it('writes every option the same way', () => {
    const t = at(4);
    t.write(pid(0), 'A TINY HIPPO!!!');
    t.write(pid(1), '  a sacred   goose. ');
    t.write(pid(2), "Cleopatra's other cat?");
    t.write(pid(3), 'what the shit');
    expect(
      listed(t)
        .map((o) => o.text)
        .sort(),
    ).toEqual(
      ['A sacred goose', 'A tiny hippo', "Cleopatra's other cat", 'What the s***', TRUTH].sort(),
    );
    expect(optionText('the Golden Walrus', 'family')).toBe(TRUTH);
  });

  it('merges identical fakes and credits both writers', () => {
    const t = at(4);
    writeAll(t, (id) => (id === pid(0) ? 'A Goose!' : id === pid(1) ? 'goose' : `fake ${id}`));
    expect(listed(t)).toHaveLength(4);
    const goose = optionBy(t, pid(0));
    expect(optionBy(t, pid(1))).toEqual(goose);
    for (const id of [pid(0), pid(1)]) {
      expect(mine(t, id).choices).not.toContain(goose.id);
      expect(t.errorOf(id, { type: 'vote', answerIds: [goose.id], final: true })).toBe(
        'You cannot vote for your own answer.',
      );
    }
    pickAll(t, (id) => (id === pid(2) ? goose.id : undefined));
    t.finish();
    expect(t.s.contestants.map((c) => c.stats.fooled)).toEqual([1, 1, 0, 0]);
  });

  it.each([3, 8, 20])('takes the truth as an answer without telling anyone, %i players', (n) => {
    const t = at(n);
    // Accepted like any answer: refusing it would give it away.
    t.write(pid(0), 'golden walrus.');
    writeAll(t);
    expect(listed(t)).toHaveLength(n);
    // The writer's phone is shaped like everyone else's: one option, their own, is missing.
    const mineView = mine(t, pid(0));
    expect(Object.keys(mineView)).toEqual(Object.keys(mine(t, pid(1))));
    expect(mineView.choices).toHaveLength(mine(t, pid(1)).choices.length);
    expect(mineView.choices).not.toContain(truthId(t));
    // Their pick of a fake fools nobody, and they are credited with finding the truth.
    pickAll(t, (id) => (id === pid(0) ? optionBy(t, pid(1)).id : undefined));
    t.finish();
    expect(t.s.contestants[1]!.stats.fooled).toBe(0);
    expect(t.paid()).toEqual(padded([10], n, 2));
  });

  it('refuses your own fake, a second pick and an unknown option', () => {
    const t = at(4);
    writeAll(t);
    const own = optionBy(t, pid(0)).id;
    const vote = (answerIds: string[]) =>
      t.errorOf(pid(0), { type: 'vote', answerIds, final: true });
    expect(vote([own])).toBe('You cannot vote for your own answer.');
    expect(vote(mine(t, pid(0)).choices.slice(0, 2))).toBe('That is too many votes.');
    expect(vote(['nope'])).not.toBe('ok');
    expect(vote([truthId(t)])).toBe('ok');
  });

  it.each([3, 8, 20])('never stalls %i players who send nothing', (n) => {
    const t = at(n);
    t.expire();
    // A list holding only the truth is no choice, so the pick is skipped.
    expect(data(t).stage).toBe('reveal');
    t.finish();
    expect(t.paid()).toEqual(Array(n).fill(0));
  });

  it('counts a pick from someone who wrote nothing', () => {
    const t = at(3);
    t.write(pid(0), 'a fake');
    t.expire();
    t.vote(pid(1), [truthId(t)]);
    t.finish();
    expect(t.paid()).toEqual([2, 10, 0]);
  });

  it.each([3, 8, 20])('refunds a hidden fake and pays its writer 2, %i players', (n) => {
    const t = at(n);
    writeAll(t);
    const target = optionBy(t, pid(0)).id;
    t.vote(pid(1), [target]);
    t.hide(target);
    expect(t.screens()).not.toContain(target);
    expect(t.waiting()).toHaveLength(n);
    expect(mine(t, pid(1)).guess).toBeNull();
    pickAll(t, (id) => (id === pid(1) ? truthId(t) : undefined));
    t.finish();
    expect(t.paid()).toEqual(padded([2, 10], n, 2));
    expect(t.s.contestants[0]!.stats.fooled).toBe(0);
  });

  it('lets the true option be hidden like any other', () => {
    const t = at(4);
    writeAll(t);
    const id = truthId(t);
    t.vote(pid(1), [id]);
    t.hide(id);
    expect(listed(t).map((o) => o.id)).not.toContain(id);
    expect(listed(t)).toHaveLength(4);
    expect(t.waiting()).toHaveLength(4);
    pickAll(t, () => undefined);
    t.finish();
    expect(t.paid()).toEqual([2, 2, 2, 2]);
  });

  it('blanks an answer hidden while writing, and one hidden at the reveal', () => {
    const early = at(4);
    early.write(pid(0), 'rude');
    early.hide(data(early).answers[0]!.id);
    writeAll(early);
    expect(listed(early)).toHaveLength(4);
    pickAll(early, () => truthId(early));
    early.finish();
    expect(early.paid()).toEqual([2, 10, 10, 10]);

    const late = at(3);
    writeAll(late);
    pickAll(late, (id) => (id === pid(0) ? truthId(late) : optionBy(late, pid(0)).id));
    late.hide(optionBy(late, pid(0)).id);
    late.finish();
    expect(late.paid()).toEqual([2, 2, 2]);
  });

  it.each([6, 8, 20])('shares a crew of %i players its truth', (n) => {
    const t = at(n, 'crews');
    writeAll(t);
    expect(data(t).stage).toBe('crewPick');
    t.expire();
    const crews = t.s.contestants;
    expect(listed(t)).toHaveLength(crews.length + 1);
    for (const crew of crews) {
      const entry = data(t).options.find((o) => o.entrantIds.includes(crew.id))!;
      for (const member of crew.memberIds) {
        expect(mine(t, member).choices).not.toContain(entry.id);
      }
    }
    // Every member of the first crew finds it; one member of the second does.
    const [first, second] = crews;
    pickAll(t, (id) =>
      first!.memberIds.includes(id) || id === second!.memberIds[0] ? truthId(t) : undefined,
    );
    t.finish();
    expect(t.paid()).toEqual(padded([10, 7], crews.length, 2));
  });

  it('credits a crew that chose the truth as its entry', () => {
    const t = at(6, 'crews');
    const crew = t.s.contestants[0]!;
    const [a, b] = crew.memberIds;
    writeAll(t, (id) => (id === a ? 'golden walrus' : `fake ${id}`));
    t.send(b!, {
      type: 'crewPick',
      answerId: data(t).answers.find((x) => x.playerId === a)!.id,
    });
    t.expire();
    expect(listed(t)).toHaveLength(t.s.contestants.length);
    pickAll(t, () => undefined);
    t.finish();
    expect(t.paid()).toEqual(padded([10], t.s.contestants.length, 2));
  });
});
