import { describe, expect, it } from 'vitest';
import type { Answer } from './actions.js';
import type { BrainState } from './missions/brain.js';
import type { EstimatePuzzle, EstimateSolution } from './missions/estimate.js';
import {
  anachronismHuntMission,
  estimateMission,
  realOrRemixMission,
  timelineSortMission,
} from './missions/index.js';
import type { HuntPuzzle, HuntSolution } from './missions/anachronismHunt.js';
import type { RemixSolution } from './missions/realOrRemix.js';
import type { TimelinePuzzle, TimelineSolution } from './missions/timelineSort.js';
import type { AnyMission } from './missions/types.js';
import type { Prompt } from './prompts/types.js';
import { starterPrompts } from './prompts/index.js';
import { atRealMission, padded, type Table } from './test-kit.js';
import { edit, pid } from './test-helpers.js';

const solution = <X>(t: Table) => t.data<BrainState>().solution as X;
const puzzle = <P>(t: Table) => t.data<BrainState>().puzzle as P;
const points = (t: Table) => t.s.contestants.map((c) => c.stats.brain);

/** The answer that is right at the current step. */
function right(t: Table): Answer {
  const { step } = t.data<BrainState>();
  switch (t.s.mission!.moduleId) {
    case 'timelineSort':
      return { kind: 'order', ids: solution<TimelineSolution>(t).order };
    case 'estimate':
      return { kind: 'number', value: solution<EstimateSolution>(t).value };
    case 'realOrRemix':
      return { kind: 'choices', picks: [solution<RemixSolution>(t).picks[step]!] };
    default:
      return { kind: 'choices', picks: [solution<HuntSolution>(t).intruder] };
  }
}

const BRAIN: [AnyMission, number, Answer][] = [
  [timelineSortMission, 45_000, { kind: 'number', value: 1 }],
  [estimateMission, 30_000, { kind: 'choices', picks: [0] }],
  [realOrRemixMission, 10_000, { kind: 'choices', picks: [2] }],
  [anachronismHuntMission, 40_000, { kind: 'choices', picks: [9] }],
];

describe.each(BRAIN)('$id', (mission, stepMs, wrongKind) => {
  it.each([3, 8, 20])('asks all %i players at once and pays the fast and right', (n) => {
    const t = atRealMission(mission, n);
    expect(t.s.timer.durationMs).toBe(stepMs);
    expect(t.waiting()).toHaveLength(n);
    while (t.data<BrainState>().stage === 'answer') {
      const answer = right(t);
      for (const id of t.waiting()) t.submit(id, answer);
    }
    expect(t.s.timer.durationMs).toBe(10_000);
    t.finish();
    expect(points(t)).toEqual(Array(n).fill(100));
    // Speed separates equal answers in the sorting and hunting games only.
    const fastest = ['timelineSort', 'anachronismHunt'].includes(mission.id);
    expect(t.paid()).toEqual(fastest ? padded([10, 7, 5], n, 2) : Array(n).fill(10));
  });

  it.each([3, 8, 20])('never stalls %i players who send nothing', (n) => {
    const t = atRealMission(mission, n);
    t.finish();
    expect(t.paid()).toEqual(Array(n).fill(0));
  });

  it.each([6, 8, 20])('scores a crew of %i players by its best member', (n) => {
    const t = atRealMission(mission, n, { mode: 'crews' });
    const [crew] = t.s.contestants;
    const best = crew!.memberIds[1]!;
    while (t.data<BrainState>().stage === 'answer') {
      t.submit(best, right(t));
      t.expire();
    }
    t.finish();
    expect(points(t)).toEqual(padded([100], t.s.contestants.length, 0));
    expect(t.paid()).toEqual(padded([10], t.s.contestants.length, 0));
  });

  it.each([3, 8, 20])('shows %i players nothing of the answer before the reveal', (n) => {
    const t = atRealMission(mission, n);
    const real = t.s;
    // Give the state a different solution: no screen may change.
    const changed = edit(real, (d) => {
      const data = d.mission!.data as BrainState;
      data.solution = scrambled(data.solution);
    });
    const before = t.screens();
    t.s = changed;
    expect(t.screens()).toBe(before);
    expect(before).not.toContain('"solution"');
    t.s = real;
    while (t.data<BrainState>().stage === 'answer') t.expire();
    expect(t.tv()).toHaveProperty('solution');
  });

  it('takes one well formed answer per step, and no votes or hiding', () => {
    const t = atRealMission(mission, 4);
    const submit = (answer: Answer) => t.errorOf(pid(0), { type: 'submit', answer });
    expect(submit(wrongKind)).toBe('That kind of answer does not fit this mission.');
    expect(submit({ kind: 'text', text: 'hello' })).not.toBe('ok');
    expect(t.errorOf(pid(0), { type: 'vote', answerIds: [], final: true })).not.toBe('ok');
    expect(t.errorOf(pid(0), { type: 'crewPick', answerId: 'a1' })).not.toBe('ok');
    expect(t.errorOf('@room', { type: 'hideAnswer', answerId: 'a1' })).not.toBe('ok');
    t.submit(pid(0), right(t));
    expect(submit(right(t))).toBe('You have already done that.');
    expect(t.waiting()).not.toContain(pid(0));
    expect(t.phone(pid(1)).missionPrivate!.answers).toEqual([]);
  });

  it('offers bots only answers that work', () => {
    const t = atRealMission(mission, 3);
    for (const action of t.module.legalActions!(t.s, pid(0))) {
      expect(t.errorOf(pid(0), action)).toBe('ok');
    }
  });
});

/** The same shape of solution with different contents. */
function scrambled(value: unknown): unknown {
  if (Array.isArray(value)) return [...value].reverse().map(scrambled);
  if (typeof value === 'number') return value + 1;
  if (typeof value === 'string') return `${value}x`;
  return Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, scrambled(v)]));
}

describe('Timeline Sort scoring', () => {
  it.each([3, 8, 20])('ranks accuracy before speed, %i players', (n) => {
    const t = atRealMission(timelineSortMission, n);
    const { order } = solution<TimelineSolution>(t);
    const [a, b, c, d] = order as [string, string, string, string];
    // Backwards and fast, one swap, then perfect and slow.
    t.submit(pid(0), { kind: 'order', ids: [d, c, b, a] });
    t.submit(pid(1), { kind: 'order', ids: [b, a, c, d] });
    t.submit(pid(2), { kind: 'order', ids: order });
    t.finish();
    expect(t.paid()).toEqual(padded([2, 7, 10], n, 0));
    expect(points(t)).toEqual(padded([0, 83, 100], n, 0));
  });

  it('needs every tile exactly once, and shows them shuffled with ids by position', () => {
    const t = atRealMission(timelineSortMission, 3);
    const ids = puzzle<TimelinePuzzle>(t).tiles.map((x) => x.id);
    expect(ids).toEqual(['t1', 't2', 't3', 't4']);
    const send = (order: string[]) =>
      t.errorOf(pid(0), { type: 'submit', answer: { kind: 'order', ids: order } });
    expect(send(ids.slice(1))).not.toBe('ok');
    expect(send(['t1', 't1', 't2', 't3'])).not.toBe('ok');
    expect(send(['t1', 't2', 't3', 'zz'])).not.toBe('ok');
  });
});

const NUMBER: Prompt[] = [
  {
    id: 'es-test',
    game: 'estimate',
    era: 'any',
    tier: 'family',
    text: 'Guess.',
    answer: { value: 1000, scale: 100, unit: 'things' },
  },
];

describe('Estimate the Past scoring', () => {
  it.each([3, 8, 20])('pays the closest, with partial points by distance, %i players', (n) => {
    const t = atRealMission(estimateMission, n, {}, NUMBER);
    expect(t.tv().puzzle).toEqual({ unit: 'things' } satisfies EstimatePuzzle);
    const guesses = [1050, 990, 5000];
    for (let i = 0; i < n; i++) {
      t.submit(pid(i), { kind: 'number', value: guesses[i] ?? 9000 + i });
    }
    t.finish();
    // Closest wins however far the rest are; the third is still third with no points.
    expect(t.paid()).toEqual(padded([7, 10, 5], n, 2));
    expect(points(t)).toEqual(padded([50, 90, 0], n, 0));
  });

  it('shares a rank between equally close guesses, early or late', () => {
    const t = atRealMission(estimateMission, 4, {}, NUMBER);
    [990, 1010, 970, 1040].forEach((value, i) => t.submit(pid(i), { kind: 'number', value }));
    t.finish();
    expect(t.paid()).toEqual([10, 10, 5, 2]);
  });

  it('shares a rank between decimal guesses the same distance away', () => {
    const prompt = { ...NUMBER[0]!, answer: { value: 12.3, scale: 6, unit: 'metres' } };
    const t = atRealMission(estimateMission, 3, {}, [prompt]);
    [12, 12.6, 20].forEach((value, i) => t.submit(pid(i), { kind: 'number', value }));
    t.finish();
    expect(t.paid()).toEqual([10, 10, 5]);
  });

  it('can place a single far-off guess', () => {
    const t = atRealMission(estimateMission, 3, {}, NUMBER);
    t.submit(pid(2), { kind: 'number', value: -1e15 });
    t.finish();
    expect(t.paid()).toEqual([0, 0, 10]);
  });
});

describe('Real or Remix scoring', () => {
  /** Player i gets their first `scores[i]` statements right. */
  function play(t: Table, scores: number[]): void {
    for (let step = 0; step < 5; step++) {
      const truth = solution<RemixSolution>(t).picks[step]!;
      expect(t.tv()).toMatchObject({ stage: `q${step + 1}`, step });
      expect((t.tv().puzzle as { statements: string[] }).statements).toHaveLength(1);
      scores.forEach((score, i) =>
        t.submit(pid(i), { kind: 'choices', picks: [step < score ? truth : 1 - truth] }),
      );
    }
    t.finish();
  }

  it.each([3, 8, 20])('ranks by how many of the 5 are right, %i players', (n) => {
    const t = atRealMission(realOrRemixMission, n);
    play(t, padded([5, 4, 3], n, 0));
    expect(t.paid()).toEqual(padded([10, 7, 5], n, 2));
    expect(points(t)).toEqual(padded([100, 80, 60], n, 0));
  });

  it('shares a rank between equal scores', () => {
    const t = atRealMission(realOrRemixMission, 4);
    play(t, [4, 4, 2, 1]);
    expect(t.paid()).toEqual([10, 10, 5, 2]);
  });

  it('shows one statement at a time and keeps the ones answered before a timeout', () => {
    const t = atRealMission(realOrRemixMission, 3);
    const seen = new Set<string>();
    t.submit(pid(0), right(t));
    for (let step = 0; step < 5; step++) {
      seen.add((t.tv().puzzle as { statements: string[] }).statements[0]!);
      expect(t.s.timer.durationMs).toBe(10_000);
      t.expire();
    }
    expect(seen.size).toBe(5);
    expect((t.tv().puzzle as { statements: string[] }).statements).toHaveLength(5);
    t.finish();
    expect(points(t)).toEqual([20, 0, 0]);
    expect(t.paid()).toEqual([10, 0, 0]);
  });
});

describe('Anachronism Hunt scoring', () => {
  it.each([3, 8, 20])('places only the right finds, fastest first, %i players', (n) => {
    const t = atRealMission(anachronismHuntMission, n);
    const { intruder } = solution<HuntSolution>(t);
    const wrong = (intruder + 1) % puzzle<HuntPuzzle>(t).things.length;
    const pick = (i: number, at: number) => t.submit(pid(i), { kind: 'choices', picks: [at] });
    pick(0, wrong);
    pick(2, intruder);
    pick(1, intruder);
    t.finish();
    expect(t.paid()).toEqual(padded([2, 7, 10], n, 0));
    expect(points(t)).toEqual(padded([0, 100, 100], n, 0));
  });

  it("points at the right thing after shuffling, for every prompt's scene", () => {
    for (const prompt of starterPrompts.filter((p) => p.game === 'anachronismHunt')) {
      const t = atRealMission(anachronismHuntMission, 3, { tone: 'cheeky' }, [
        { ...prompt, tier: 'family' },
      ]);
      const answer = prompt.answer as { things: string[]; intruder: number };
      expect(puzzle<HuntPuzzle>(t).things[solution<HuntSolution>(t).intruder]).toBe(
        answer.things[answer.intruder],
      );
    }
  });
});
