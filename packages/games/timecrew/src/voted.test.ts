import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR } from './actions.js';
import type { CreativeState } from './missions/creative.js';
import {
  breakingNewsMission,
  eraMashupMission,
  explainItToMission,
  oneStarReviewMission,
} from './missions/index.js';
import type { AnyMission } from './missions/types.js';
import { starterPrompts } from './prompts/index.js';
import { atRealMission, padded, type Table } from './test-kit.js';
import { pid } from './test-helpers.js';

const VOTED: AnyMission[] = [
  explainItToMission,
  breakingNewsMission,
  oneStarReviewMission,
  eraMashupMission,
];

interface ShownGroup {
  kind: 'matchup' | 'grid';
  answers: { id: string; text: string; entrantId?: string }[];
}

const data = (t: Table) => t.data<CreativeState>();
const groups = (t: Table) => t.tv().groups as ShownGroup[];
const answerBy = (t: Table, playerId: string) =>
  data(t).answers.find((a) => a.playerId === playerId)!;

function writeAll(t: Table): void {
  for (const id of t.waiting()) t.write(id, `words from ${id}`);
}

/** Every voter finishes the ballot, preferring authors who sit earlier. */
function voteAll(t: Table): void {
  const seat = (answerId: string) =>
    t.s.players.findIndex((p) => p.id === data(t).answers.find((a) => a.id === answerId)!.playerId);
  const stage = data(t).stage;
  for (const id of t.waiting()) {
    if (data(t).stage !== stage) return;
    const { choices } = t.phone(id).missionPrivate as {
      choices: { answerIds: string[]; max: number }[];
    };
    t.vote(
      id,
      choices.flatMap((c) => [...c.answerIds].sort((a, b) => seat(a) - seat(b)).slice(0, c.max)),
    );
  }
}

function playVotes(t: Table): void {
  while (data(t).stage === 'ballot' || data(t).stage === 'stars') voteAll(t);
}

describe.each(VOTED)('$id', (mission) => {
  it.each([3, 8, 20])('asks %i players for one of its own prompts, for 75 seconds', (n) => {
    const t = atRealMission(mission, n);
    const prompt = starterPrompts.find((p) => p.id === t.s.mission!.promptId)!;
    expect(prompt.game).toBe(mission.id);
    expect(t.tv().promptText).toBe(prompt.text);
    expect(t.s.timer.durationMs).toBe(75_000);
    expect(t.waiting()).toHaveLength(n);
  });

  it.each([
    [3, 1, 0],
    [8, 4, 0],
    [20, 6, 8],
  ])('lays out the vote for %i players', (n, matchups, inGrid) => {
    const t = atRealMission(mission, n);
    writeAll(t);
    expect(groups(t)).toHaveLength(matchups);
    expect(groups(t).every((g) => g.kind === 'matchup')).toBe(true);
    expect(JSON.stringify(t.tv())).not.toContain('entrantId');
    voteAll(t);
    if (inGrid === 0) return expect(data(t).stage).toBe('reveal');
    expect(data(t).stage).toBe('stars');
    expect(groups(t)).toHaveLength(1);
    expect(groups(t)[0]!.answers).toHaveLength(inGrid);
  });

  it('pays 10, 7 and 2 in a 3 player vote', () => {
    const t = atRealMission(mission, 3);
    writeAll(t);
    playVotes(t);
    t.finish();
    expect(t.paid()).toEqual([10, 7, 2]);
    expect(t.s.contestants.map((c) => c.stats.votes)).toEqual([2, 1, 0]);
  });

  it('gives each of the 4 matchup winners of 8 players the top payout', () => {
    const t = atRealMission(mission, 8);
    writeAll(t);
    const winners = groups(t).map((g) => {
      const authors = g.answers.map((a) => data(t).answers.find((x) => x.id === a.id)!.playerId);
      return authors.sort()[0]!;
    });
    playVotes(t);
    t.finish();
    expect(t.paid()).toEqual(t.s.players.map((p) => (winners.includes(p.id) ? 10 : 2)));
  });

  it.each([3, 8, 20])('pays the only answer with votes best, of %i players', (n) => {
    const t = atRealMission(mission, n);
    writeAll(t);
    const favourite = answerBy(t, pid(0)).id;
    while (data(t).stage === 'ballot' || data(t).stage === 'stars') {
      const stage = data(t).stage;
      for (const id of t.waiting()) {
        if (data(t).stage !== stage) break;
        const { choices } = t.phone(id).missionPrivate as { choices: { answerIds: string[] }[] };
        const listed = choices.some((c) => c.answerIds.includes(favourite));
        t.vote(id, listed ? [favourite] : []);
      }
    }
    t.finish();
    expect(t.paid()).toEqual(padded([10], n, 2));
    expect(t.s.contestants[0]!.stats.votes).toBeGreaterThan(0);
  });

  it.each([3, 8, 20])('refuses a self-vote at every step with %i players', (n) => {
    const t = atRealMission(mission, n);
    writeAll(t);
    let refused = 0;
    while (data(t).stage === 'ballot' || data(t).stage === 'stars') {
      const shown = groups(t).flatMap((g) => g.answers.map((a) => a.id));
      for (const p of t.s.players) {
        const own = answerBy(t, p.id).id;
        if (!shown.includes(own)) continue;
        expect(t.errorOf(p.id, { type: 'vote', answerIds: [own], final: true })).toBe(
          'You cannot vote for your own answer.',
        );
        refused += 1;
      }
      voteAll(t);
    }
    expect(refused).toBe(n);
  });

  it.each([3, 8, 20])('never stalls %i players who send nothing', (n) => {
    const t = atRealMission(mission, n);
    t.finish();
    expect(t.paid()).toEqual(Array(n).fill(0));
  });

  it.each([3, 8, 20])('pays 2 for a blank and 0 for silence with %i players', (n) => {
    const t = atRealMission(mission, n);
    t.write(pid(0), 'a real one');
    t.write(pid(1), '  ');
    t.finish();
    expect(t.paid()).toEqual([10, 2, ...Array(n - 2).fill(0)]);
  });

  it.each([3, 8, 20])('drops a hidden answer from every screen with %i players', (n) => {
    const t = atRealMission(mission, n);
    writeAll(t);
    const author = groups(t)[0]!.answers[0]!.id;
    const playerId = data(t).answers.find((a) => a.id === author)!.playerId;
    t.hide(author);
    expect(JSON.stringify(t.module.getHostView(t.s))).not.toContain(`words from ${playerId}"`);
    playVotes(t);
    t.finish();
    expect(t.paid()[t.s.players.findIndex((p) => p.id === playerId)]).toBe(2);
  });

  it.each([6, 8, 20])('runs %i players in crews: write, pick, vote, paid as one', (n) => {
    const t = atRealMission(mission, n, { mode: 'crews' });
    expect(t.waiting()).toHaveLength(n);
    writeAll(t);
    expect(data(t).stage).toBe('crewPick');
    t.expire();
    expect(groups(t).flatMap((g) => g.answers)).toHaveLength(t.s.contestants.length);
    for (const crew of t.s.contestants) {
      const entry = data(t).entries[crew.id]!;
      for (const member of crew.memberIds) {
        expect(t.errorOf(member, { type: 'vote', answerIds: [entry], final: true })).not.toBe('ok');
      }
    }
    playVotes(t);
    t.finish();
    expect(t.paid()).toHaveLength(t.s.contestants.length);
    expect(t.paid()).toContain(10);
  });

  it('plays crews of 3 players solo', () => {
    expect(atRealMission(mission, 3, { mode: 'crews' }).s.mode).toBe('solo');
  });

  it('only lets the room hide', () => {
    const t = atRealMission(mission, 4);
    writeAll(t);
    const id = data(t).answers[0]!.id;
    expect(t.errorOf(pid(0), { type: 'hideAnswer', answerId: id })).not.toBe('ok');
    expect(t.errorOf(ROOM_ACTOR, { type: 'hideAnswer', answerId: id })).toBe('ok');
  });
});
