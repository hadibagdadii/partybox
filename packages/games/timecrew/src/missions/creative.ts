/**
 * The creative mini game kit: write, crew pick, ballot, reveal. Missions where players vote are
 * built on it, so anonymity, timers, voting at scale and hiding work the same everywhere.
 */
import type { GameError, Rng } from '@partybox/shared';
import type { Answer } from '../actions.js';
import { err } from '../ctx.js';
import { shown } from '../filter.js';
import type { Tone } from '../ids.js';
import { shuffle } from '../random.js';
import { ANSWER_MAX, FEATURED_MATCHUPS, GALLERY_MIN_ENTRANTS, STARS } from '../rules.js';
import { theme } from '../theme.js';
import type {
  MissionAction,
  MissionEntrant,
  MissionEntry,
  MissionModule,
  MissionPlacement,
} from './types.js';

export type CreativeStage = 'write' | 'crewPick' | 'ballot' | 'stars' | 'reveal' | 'done';

export interface CreativeAnswer {
  /** Random, so it says nothing about who wrote it or when. */
  id: string;
  entrantId: string;
  playerId: string;
  text: string;
  /** Submission order, which breaks crew pick ties. */
  order: number;
  hidden: boolean;
}

export interface Group {
  id: string;
  kind: 'matchup' | 'grid';
  answerIds: string[];
}

export interface CreativeState {
  stage: CreativeStage;
  promptText: string;
  tone: Tone;
  entrants: MissionEntrant[];
  voters: { playerId: string; entrantId: string | null }[];
  /** One matchup of everyone, never a gallery. */
  duel: boolean;
  answers: CreativeAnswer[];
  /** Crew picks: player id to answer id. */
  picks: Record<string, string>;
  /** Each entrant's answer at the table; set once writing and crew picks are over. */
  entries: Record<string, string>;
  groups: Group[];
  /** Answer ids each voter has chosen, across both ballot stages. */
  votes: Record<string, string[]>;
  /** Voters who finished the current ballot stage. */
  done: string[];
}

export interface CreativeTimes {
  write: number;
  crewPick: number;
  ballot: number;
  reveal: number;
}

export interface CreativeConfig {
  id: string;
  times: CreativeTimes;
  duel?: boolean;
}

const isBlank = (a: CreativeAnswer): boolean => a.text.trim() === '';
/** In play: not blank and not hidden. */
const isLive = (a: CreativeAnswer): boolean => !a.hidden && !isBlank(a);

const answerById = (s: CreativeState, id: string): CreativeAnswer | undefined =>
  s.answers.find((a) => a.id === id);

export const liveAnswers = (s: CreativeState, group: Group): CreativeAnswer[] =>
  group.answerIds.map((id) => answerById(s, id)!).filter(isLive);

/** A group needs votes only while two or more answers are in play. */
const isOpen = (s: CreativeState, group: Group): boolean => liveAnswers(s, group).length >= 2;

const groupsAt = (s: CreativeState, stage: CreativeStage): Group[] =>
  s.groups.filter((g) => g.kind === (stage === 'stars' ? 'grid' : 'matchup'));

const openGroups = (s: CreativeState, stage: CreativeStage): Group[] =>
  groupsAt(s, stage).filter((g) => isOpen(s, g));

/**
 * Who votes on a group: everyone not in the matchup, or, when that is nobody, everyone. Nobody may
 * vote for their own entrant either way. The grid is open to all.
 */
export function groupVoters(s: CreativeState, group: Group): CreativeState['voters'] {
  if (group.kind === 'grid') return s.voters;
  const inGroup = new Set(group.answerIds.map((id) => answerById(s, id)!.entrantId));
  const outside = s.voters.filter((v) => v.entrantId === null || !inGroup.has(v.entrantId));
  return outside.length > 0 ? outside : s.voters;
}

/** The answers in `group` this player may vote for. */
export function choicesFor(s: CreativeState, playerId: string, group: Group): CreativeAnswer[] {
  const voter = groupVoters(s, group).find((v) => v.playerId === playerId);
  if (!voter) return [];
  return liveAnswers(s, group).filter((a) => a.entrantId !== voter.entrantId);
}

/** A crew's answers that can still be picked. */
const candidates = (s: CreativeState, entrantId: string): CreativeAnswer[] =>
  s.answers.filter((a) => a.entrantId === entrantId && isLive(a));

const pickingEntrants = (s: CreativeState): MissionEntrant[] =>
  s.entrants.filter((e) => candidates(s, e.id).length >= 2);

function waitingOn(s: CreativeState): string[] {
  switch (s.stage) {
    case 'write':
      return s.entrants
        .flatMap((e) => e.memberIds)
        .filter((id) => !s.answers.some((a) => a.playerId === id));
    case 'crewPick':
      return pickingEntrants(s)
        .flatMap((e) => e.memberIds)
        .filter((id) => !(id in s.picks));
    case 'ballot':
    case 'stars':
      // Every voter, even with nothing to choose, so the list says nothing about authorship.
      return s.voters.map((v) => v.playerId).filter((id) => !s.done.includes(id));
    case 'reveal':
    case 'done':
      return [];
  }
}

/** Most crew picks; a tie goes to the answer submitted first. */
function chooseEntry(s: CreativeState, entrant: MissionEntrant): CreativeAnswer | undefined {
  const count = (a: CreativeAnswer) =>
    entrant.memberIds.filter((id) => s.picks[id] === a.id).length;
  return candidates(s, entrant.id).sort((a, b) => count(b) - count(a) || a.order - b.order)[0];
}

/** Pairs up the entries: one 3-way if odd, and from 9 entrants a capped set plus a grid. */
export function makeGroups(answerIds: string[], gallery: boolean): Group[] {
  const n = answerIds.length;
  if (n === 0) return [];
  const most = gallery ? FEATURED_MATCHUPS : n;
  const matchups = Math.max(1, Math.min(most, Math.floor(n / 2)));
  const sizes: number[] = Array.from({ length: matchups }, () => Math.min(2, n));
  const left = n - sizes.reduce((a, b) => a + b, 0);
  if (left === 1) sizes[sizes.length - 1]! += 1;
  let at = 0;
  const groups: Group[] = sizes.map((size, i) => {
    const group: Group = {
      id: `g${i + 1}`,
      kind: 'matchup',
      answerIds: answerIds.slice(at, at + size),
    };
    at += size;
    return group;
  });
  if (at < n) groups.push({ id: 'grid', kind: 'grid', answerIds: answerIds.slice(at) });
  return groups;
}

function setTable(s: CreativeState, rng: Rng): void {
  const table: string[] = [];
  for (const entrant of s.entrants) {
    const entry = chooseEntry(s, entrant);
    if (!entry) continue;
    s.entries[entrant.id] = entry.id;
    table.push(entry.id);
  }
  const gallery = !s.duel && s.entrants.length >= GALLERY_MIN_ENTRANTS;
  s.groups = makeGroups(shuffle(table, rng), gallery);
}

function moveTo(s: CreativeState, stage: CreativeStage): void {
  s.stage = stage;
  s.done = [];
}

/** Leaves the current stage, skipping any with nothing to decide. */
function advance(s: CreativeState, rng: Rng): void {
  switch (s.stage) {
    case 'write':
      if (pickingEntrants(s).length > 0) return moveTo(s, 'crewPick');
      setTable(s, rng);
      break;
    case 'crewPick':
      setTable(s, rng);
      break;
    case 'ballot':
      return moveTo(s, openGroups(s, 'stars').length > 0 ? 'stars' : 'reveal');
    case 'stars':
      return moveTo(s, 'reveal');
    case 'reveal':
      return moveTo(s, 'done');
    case 'done':
      return;
  }
  if (openGroups(s, 'ballot').length > 0) moveTo(s, 'ballot');
  else moveTo(s, openGroups(s, 'stars').length > 0 ? 'stars' : 'reveal');
}

/** Ends a stage early once nobody is left to act, or a hide left nothing to vote on. */
function settle(s: CreativeState, rng: Rng): void {
  const voting = s.stage === 'ballot' || s.stage === 'stars';
  if (voting && openGroups(s, s.stage).length === 0) return advance(s, rng);
  if (s.stage === 'write' || s.stage === 'crewPick' || voting) {
    if (waitingOn(s).length === 0) advance(s, rng);
  }
}

function newAnswerId(s: CreativeState, rng: Rng): string {
  let id: string;
  do id = `a${rng.int(0x7fffffff).toString(36)}`;
  while (answerById(s, id));
  return id;
}

const fair = (x: number): number => Math.round(x * 1e9) / 1e9;

/** Votes divided by a fair share of them, so groups of different sizes compare. */
function scoreOf(s: CreativeState, entry: CreativeAnswer): { votes: number; score: number } {
  const group = s.groups.find((g) => g.answerIds.includes(entry.id))!;
  const live = liveAnswers(s, group);
  // Alone in its group: a fair share without a vote.
  if (live.length < 2) return { votes: 0, score: 1 };
  const voters = groupVoters(s, group);
  const votes = voters.filter((v) => s.votes[v.playerId]?.includes(entry.id)).length;
  const possible =
    group.kind === 'matchup'
      ? voters.length
      : voters.reduce((n, v) => n + Math.min(STARS, choicesFor(s, v.playerId, group).length), 0);
  return { votes, score: possible === 0 ? 0 : fair((votes * live.length) / possible) };
}

function entries(s: CreativeState): MissionEntry[] {
  return s.entrants.map((entrant) => {
    const entry = answerById(s, s.entries[entrant.id] ?? '');
    const { votes, score } = entry && isLive(entry) ? scoreOf(s, entry) : { votes: 0, score: 0 };
    return {
      entrantId: entrant.id,
      submitted: s.answers.some((a) => a.entrantId === entrant.id),
      score,
      votes,
      brain: 0,
      fooled: 0,
    };
  });
}

/** Competition ranking: ties share a rank and the next one is skipped. A score of 0 never places. */
export function rankByScore(list: readonly MissionEntry[]): MissionPlacement[] {
  return list.map((e) => ({
    entrantId: e.entrantId,
    rank: e.score > 0 ? 1 + list.filter((o) => o.score > e.score).length : null,
  }));
}

function ballotFor(s: CreativeState, playerId: string, last: boolean): string[] {
  return openGroups(s, s.stage).flatMap((group) => {
    const choices = choicesFor(s, playerId, group);
    if (last) choices.reverse();
    return choices.slice(0, group.kind === 'grid' ? STARS : 1).map((a) => a.id);
  });
}

export function createCreativeMission({
  id,
  times,
  duel = false,
}: CreativeConfig): MissionModule<CreativeState> {
  return {
    id,
    family: 'creative',

    setup: (prompt, entrants, ctx) => ({
      stage: 'write',
      promptText: prompt.text,
      tone: ctx.tone,
      entrants: entrants.map((e) => ({ id: e.id, memberIds: [...e.memberIds] })),
      voters: ctx.voters.map((v) => ({ ...v })),
      duel,
      answers: [],
      picks: {},
      entries: {},
      groups: [],
      votes: {},
      done: [],
    }),

    submit(s, playerId, answer: Answer, rng): GameError | null {
      const entrant = s.entrants.find((e) => e.memberIds.includes(playerId));
      if (!entrant) return err('not_your_turn', theme.errors.notYourTurnToWrite);
      if (s.stage !== 'write') return err('wrong_phase', theme.errors.notWriting);
      if (s.answers.some((a) => a.playerId === playerId)) {
        return err('invalid_action', theme.errors.alreadyDone);
      }
      if (answer.kind !== 'text') return err('invalid_action', theme.errors.badAnswer);
      if (answer.text.length > ANSWER_MAX) return err('invalid_action', theme.errors.tooLong);
      s.answers.push({
        id: newAnswerId(s, rng),
        entrantId: entrant.id,
        playerId,
        text: answer.text.trim(),
        order: s.answers.length,
        hidden: false,
      });
      settle(s, rng);
      return null;
    },

    crewPick(s, playerId, answerId, rng): GameError | null {
      if (s.stage !== 'crewPick') return err('wrong_phase', theme.errors.notVoting);
      const entrant = pickingEntrants(s).find((e) => e.memberIds.includes(playerId));
      if (!entrant) return err('not_your_turn', theme.errors.notVoter);
      if (playerId in s.picks) return err('invalid_action', theme.errors.alreadyDone);
      if (!candidates(s, entrant.id).some((a) => a.id === answerId)) {
        return err('invalid_action', theme.errors.noSuchAnswer);
      }
      s.picks[playerId] = answerId;
      settle(s, rng);
      return null;
    },

    vote(s, playerId, answerIds, final, rng): GameError | null {
      if (s.stage !== 'ballot' && s.stage !== 'stars') {
        return err('wrong_phase', theme.errors.notVoting);
      }
      const voter = s.voters.find((v) => v.playerId === playerId);
      if (!voter) return err('not_your_turn', theme.errors.notVoter);
      if (s.done.includes(playerId)) return err('invalid_action', theme.errors.ballotDone);
      if (new Set(answerIds).size !== answerIds.length) {
        return err('invalid_action', theme.errors.tooManyVotes);
      }
      const used = new Map<string, number>();
      const open = openGroups(s, s.stage);
      for (const answerId of answerIds) {
        const group = open.find((g) => g.answerIds.includes(answerId));
        const answer = answerById(s, answerId);
        if (!group || !answer || !isLive(answer)) {
          return err('invalid_action', theme.errors.noSuchAnswer);
        }
        if (answer.entrantId === voter.entrantId) {
          return err('invalid_action', theme.errors.ownAnswer);
        }
        if (!choicesFor(s, playerId, group).some((a) => a.id === answerId)) {
          return err('invalid_action', theme.errors.notVoter);
        }
        const count = (used.get(group.id) ?? 0) + 1;
        if (count > (group.kind === 'grid' ? STARS : 1)) {
          return err('invalid_action', theme.errors.tooManyVotes);
        }
        used.set(group.id, count);
      }
      const stageIds = new Set(groupsAt(s, s.stage).flatMap((g) => g.answerIds));
      const earlier = (s.votes[playerId] ?? []).filter((a) => !stageIds.has(a));
      s.votes[playerId] = [...earlier, ...answerIds];
      if (final) {
        s.done.push(playerId);
        settle(s, rng);
      }
      return null;
    },

    expire: (s, rng) => advance(s, rng),

    hide(s, answerId, rng): GameError | null {
      const answer = answerById(s, answerId);
      if (!answer || answer.hidden || s.stage === 'done') {
        return err('invalid_action', theme.errors.noSuchAnswer);
      }
      answer.hidden = true;
      if (s.stage === 'crewPick') {
        // That crew picks again from what is left.
        const crew = s.entrants.find((e) => e.id === answer.entrantId)!;
        for (const member of crew.memberIds) delete s.picks[member];
      } else if (
        (s.stage === 'ballot' || s.stage === 'stars') &&
        groupsAt(s, s.stage).some((g) => g.answerIds.includes(answerId))
      ) {
        // Refund the votes, and ask every voter to finish again: reopening only those who voted
        // for it would show who they were.
        for (const voter of Object.keys(s.votes)) {
          s.votes[voter] = s.votes[voter]!.filter((a) => a !== answerId);
        }
        s.done = [];
      }
      // Writing stays open: hiding there removes nobody from the waiting list.
      if (s.stage !== 'write') settle(s, rng);
      return null;
    },

    timer(s) {
      const durations: Record<Exclude<CreativeStage, 'done'>, number> = {
        write: times.write,
        crewPick: times.crewPick,
        ballot: times.ballot,
        stars: times.ballot,
        reveal: times.reveal,
      };
      return s.stage === 'done' ? null : { id: s.stage, durationMs: durations[s.stage] };
    },

    waitingOn,

    legalActions(s, playerId): MissionAction[] {
      if (!waitingOn(s).includes(playerId)) return [];
      switch (s.stage) {
        case 'write':
          return [{ type: 'submit', answer: { kind: 'text', text: theme.botAnswer } }];
        case 'crewPick': {
          const entrant = s.entrants.find((e) => e.memberIds.includes(playerId))!;
          return candidates(s, entrant.id).map((a) => ({ type: 'crewPick', answerId: a.id }));
        }
        case 'ballot':
        case 'stars':
          return [
            { type: 'vote', answerIds: ballotFor(s, playerId, false), final: true },
            { type: 'vote', answerIds: ballotFor(s, playerId, true), final: true },
            { type: 'vote', answerIds: [], final: true },
          ];
        default:
          return [];
      }
    },

    publicView(s) {
      const base = { stage: s.stage, promptText: s.promptText };
      const text = (a: CreativeAnswer) => shown(a.text, s.tone);
      switch (s.stage) {
        case 'write':
          return { ...base, submitted: s.answers.map((a) => a.playerId).sort() };
        case 'crewPick':
          return { ...base, picked: Object.keys(s.picks).sort() };
        case 'ballot':
        case 'stars':
          return {
            ...base,
            groups: openGroups(s, s.stage).map((g) => ({
              id: g.id,
              kind: g.kind,
              answers: liveAnswers(s, g).map((a) => ({ id: a.id, text: text(a) })),
            })),
            done: [...s.done].sort(),
          };
        case 'reveal':
        case 'done': {
          const results = entries(s);
          return {
            ...base,
            groups: s.groups.map((g) => ({
              id: g.id,
              kind: g.kind,
              answers: liveAnswers(s, g).map((a) => ({
                id: a.id,
                text: text(a),
                entrantId: a.entrantId,
                votes: results.find((e) => e.entrantId === a.entrantId)!.votes,
              })),
            })),
            placement: rankByScore(results),
          };
        }
      }
    },

    privateView(s, playerId) {
      const entrant = s.entrants.find((e) => e.memberIds.includes(playerId));
      const mine = s.answers.find((a) => a.playerId === playerId);
      const voting = s.stage === 'ballot' || s.stage === 'stars';
      return {
        writes: entrant !== undefined,
        answer: mine ? shown(mine.text, s.tone) : null,
        candidates:
          s.stage === 'crewPick' && entrant
            ? candidates(s, entrant.id).map((a) => ({
                id: a.id,
                text: shown(a.text, s.tone),
                mine: a.playerId === playerId,
              }))
            : [],
        pick: s.picks[playerId] ?? null,
        choices: voting
          ? openGroups(s, s.stage).map((g) => ({
              groupId: g.id,
              answerIds: choicesFor(s, playerId, g).map((a) => a.id),
              max: g.kind === 'grid' ? STARS : 1,
            }))
          : [],
        votes: [...(s.votes[playerId] ?? [])],
        done: s.done.includes(playerId),
      };
    },

    tally: (s) => ({ entries: entries(s) }),
    placement: (s) => rankByScore(entries(s)),
  };
}
