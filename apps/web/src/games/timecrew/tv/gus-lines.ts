/**
 * What GUS says about one view update: at most one line per update (one board batch, a stage
 * change, an award), built only from the TV's public view. When a batch holds several events, the
 * most important kind wins and its line sums up every event of that kind.
 */
import {
  DIE,
  theme,
  type GusLine,
  type GusLineContext,
  type GusMoodId,
  type SpaceType,
  type TimecrewEvent,
  type TimecrewHostView,
} from '@partybox/timecrew/client';
import type { VariantBag } from './gus-variety';
import { isBrain, tvMission } from './mission-view';

const L = theme.gusLines;

export interface GusCue {
  /** Names the variant set, for the no-repeat rotation. */
  category: string;
  lines: readonly GusLine[];
  ctx: GusLineContext;
}

export interface SpokenLine {
  text: string;
  mood: GusMoodId;
}

/** Spaces in order of how loud they are on the TV: the wildest one is the one GUS mentions. */
const SPACE_PRIORITY: readonly SpaceType[] = [
  'wormhole',
  'paradox',
  'glitch',
  'gus',
  'duel',
  'shop',
  'chronon',
];

const ctx = (names: readonly string[], extra = ''): GusLineContext => ({
  who: theme.tv.who(names),
  n: names.length,
  extra,
});

/** Events new since the last view: this round's log grows, and starts over each round. */
export function newEvents(prev: TimecrewHostView, next: TimecrewHostView): TimecrewEvent[] {
  if (prev.round !== next.round) return next.log;
  return next.log.length >= prev.log.length ? next.log.slice(prev.log.length) : next.log;
}

const stageOf = (view: TimecrewHostView): string | null =>
  (view.mission?.view ?? view.duel?.view)?.stage ?? null;

/** The line for one update, or null when nothing worth a word happened. */
export function gusCue(prev: TimecrewHostView | null, next: TimecrewHostView): GusCue | null {
  // A fresh page (a TV refresh) says nothing: it would repeat whatever was last said.
  if (!prev) return null;
  const name = (id: string) => next.contestants.find((c) => c.id === id)?.name ?? '';
  const events = newEvents(prev, next);
  const ofType = <T extends TimecrewEvent['type']>(type: T) =>
    events.filter((e): e is Extract<TimecrewEvent, { type: T }> => e.type === type);

  // The ending, then the audit.
  if (ofType('gameOver').length > 0) return { category: 'reboot', lines: L.reboot, ctx: ctx([]) };
  const award = ofType('award')[0];
  if (award) {
    const winners = award.award.winnerIds.map(name);
    return {
      category: `award.${award.award.id}`,
      lines: L.award[award.award.id],
      ctx: ctx(winners),
    };
  }
  if (ofType('auditStarted').length > 0) {
    return { category: 'auditStart', lines: L.auditStart, ctx: ctx([]) };
  }

  // Missions: the intro when one starts, the reveal when its votes are in.
  const mission = tvMission(next);
  const started = ofType('missionStarted')[0] ?? ofType('duelStarted')[0];
  if (mission && (started || prev.phase !== next.phase)) {
    const id = mission.missionId;
    if (stageOf(prev) === null || prev.phase !== next.phase) {
      return { category: `intro.${id}`, lines: L.missionIntro[id], ctx: ctx([]) };
    }
  }
  if (mission && stageOf(next) === 'reveal' && stageOf(prev) !== 'reveal') {
    const id = mission.missionId;
    if (mission.duel) return { category: 'revealDuel', lines: L.revealDuel, ctx: ctx([]) };
    if (id === 'fakeHistory') {
      return { category: 'revealFakeHistory', lines: L.revealFakeHistory, ctx: ctx([]) };
    }
    if (isBrain(id)) return { category: 'revealBrain', lines: L.revealBrain, ctx: ctx([]) };
    return { category: 'revealCreative', lines: L.revealCreative, ctx: ctx([]) };
  }

  const paradox = ofType('paradox')[0];
  if (paradox) {
    return {
      category: `paradox.${paradox.event}`,
      lines: L.paradoxEvent[paradox.event],
      ctx: ctx([]),
    };
  }

  // Repairs: who bought a Fix Token, and who reached the anomaly without the money.
  const buyers = ofType('tokenBought').map((e) => e.contestantId);
  if (buyers.length > 0) {
    return { category: 'tokenBought', lines: L.tokenBought, ctx: ctx(buyers.map(name)) };
  }
  const broke = ofType('reachedAnomaly')
    .map((e) => e.contestantId)
    .filter((id) => !buyers.includes(id));
  if (broke.length > 0) {
    return { category: 'cantAfford', lines: L.cantAfford, ctx: ctx(broke.map(name)) };
  }

  // Space effects: the loudest kind of space in the batch, with everyone who landed on it.
  const batches = ofType('batch');
  for (const space of SPACE_PRIORITY) {
    const hits = batches.filter((b) => b.space === space).flatMap((b) => b.results);
    if (hits.length === 0) continue;
    const ids = [...new Set(hits.map((r) => r.contestantId))];
    const card = hits.find((r) => r.card)?.card;
    const extra = space === 'gus' && card ? theme.gusCards[card].text : '';
    return { category: space, lines: L[space], ctx: ctx(ids.map(name), extra) };
  }

  // Rolls: everyone high, everyone low, or a mixed bag.
  const moves = ofType('moved');
  if (moves.length > 0) {
    const ids = [...new Set(moves.map((m) => m.contestantId))];
    const rolls = moves.map((m) => m.roll);
    const high = rolls.every((r) => r >= DIE - 1);
    const low = rolls.every((r) => r <= 2);
    if (high || low) {
      const extra = String(high ? Math.max(...rolls) : Math.min(...rolls));
      const category = high ? 'rollHigh' : 'rollLow';
      return { category, lines: L[category], ctx: ctx(ids.map(name), extra) };
    }
    return { category: 'rollMixed', lines: L.rollMixed, ctx: ctx(ids.map(name)) };
  }
  return null;
}

/** The variant to say, drawn from the room's rotation. */
export function speak(cue: GusCue, bag: VariantBag, round: number): SpokenLine {
  const line = cue.lines[bag.draw(cue.category, cue.lines.length, round)]!;
  return { text: line.say(cue.ctx), mood: line.mood };
}

/** The Director line, said by the closing scene once the eras are back. */
export function directorCue(view: TimecrewHostView): GusCue {
  const names = (view.winners ?? []).map(
    (id) => view.contestants.find((c) => c.id === id)?.name ?? '',
  );
  return { category: 'director', lines: L.director, ctx: ctx(names) };
}
