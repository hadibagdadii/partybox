/** Runs missions and duels inside the round: timers, payouts, and duel stakes. */
import type { GameError } from '@partybox/shared';
import type { Answer } from '../actions.js';
import { spaceAt } from '../board.js';
import { contestant, emit, enter, err, rollerOf, startTimer, take, type Ctx } from '../ctx.js';
import { selectPrompt } from '../prompts/select.js';
import { startRepair } from '../repair.js';
import { DUEL_STAKE, PARTICIPATION, PAYOUTS } from '../rules.js';
import type { ActiveMission, Duel, Payout, TimecrewState } from '../state.js';
import { theme } from '../theme.js';
import { chooseMission } from './schedule.js';
import type { AnyMission, MissionContext, MissionEntrant, MissionResult } from './types.js';

export function missionModule(ctx: Pick<Ctx, 'config'>, id: string): AnyMission {
  const found = [...ctx.config.missions, ctx.config.duel].find((m) => m.id === id);
  if (!found) throw new Error(`no mission ${id}`);
  return found;
}

/** Draws a prompt and sets up one mission. */
function prepare(
  ctx: Ctx,
  module: AnyMission,
  entrants: MissionEntrant[],
  voters: MissionContext['voters'],
): ActiveMission {
  const { s } = ctx;
  const { prompt, used } = selectPrompt(
    ctx.config.prompts,
    {
      game: module.id,
      era: spaceAt(s.anomaly).era,
      tone: s.options.tone,
      used: s.usedPromptIds,
    },
    ctx.rng,
  );
  s.usedPromptIds = used;
  const data: unknown = module.setup(prompt, entrants, {
    voters,
    tone: s.options.tone,
    rng: ctx.rng,
  });
  return { moduleId: module.id, promptId: prompt.id, data };
}

const voterList = (s: TimecrewState) =>
  s.players.map((p) => ({ playerId: p.id, entrantId: p.contestantId }));

export function startMission(ctx: Ctx): void {
  const { s } = ctx;
  const module = chooseMission(ctx.config.missions, s.missionHistory, ctx.rng);
  s.missionHistory.push(module.id);
  s.mission = prepare(
    ctx,
    module,
    s.contestants.map((c) => ({ id: c.id, memberIds: [...c.memberIds] })),
    voterList(s),
  );
  emit(ctx, { type: 'missionStarted', missionId: module.id });
  enter(s, 'mission', module.timer(s.mission.data)!.durationMs);
}

/** The players who write for a duel: each side's roller. */
export const duelWriters = (s: TimecrewState, duel: Duel): string[] =>
  [duel.challengerId, duel.targetId].map((id) => rollerOf(s, contestant(s, id)));

/** Whether a duel's mission still takes answers. */
export const isWriting = (module: AnyMission, mission: ActiveMission): boolean =>
  module.timer(mission.data)?.id === 'write';

/** Sets up every queued duel and lets them all write at once, or moves on to repairs. */
export function startDuels(ctx: Ctx): void {
  const { s } = ctx;
  if (s.duels.length === 0) return startRepair(ctx);
  const module = ctx.config.duel;
  s.duelMissions = s.duels.map((duel) => {
    const sides = [duel.challengerId, duel.targetId];
    return prepare(
      ctx,
      module,
      sides.map((id) => ({ id, memberIds: [rollerOf(s, contestant(s, id))] })),
      voterList(s).filter((v) => !sides.includes(v.entrantId)),
    );
  });
  s.duelIndex = 0;
  enter(s, 'duelWrite', module.timer(s.duelMissions[0]!.data)!.durationMs);
}

/** Puts the duel at `duelIndex` to the vote, or moves on to repairs when there are none left. */
function startDuelVote(ctx: Ctx): void {
  const { s } = ctx;
  const mission = s.duelMissions.shift();
  if (!mission) return startRepair(ctx);
  s.mission = mission;
  emit(ctx, { type: 'duelStarted', ...s.duels[s.duelIndex]! });
  enter(s, 'duel', ctx.config.duel.timer(mission.data)!.durationMs);
}

const writingDone = (ctx: Ctx): boolean =>
  ctx.s.duelMissions.every((m) => !isWriting(ctx.config.duel, m));

/**
 * The duel this player writes for next, as an index into `duels`. A player in several duels writes
 * them one after another, inside the one timer.
 */
export function duelTurn(config: Ctx['config'], s: TimecrewState, playerId: string): number | null {
  const at = s.duelMissions.findIndex(
    (m) => isWriting(config.duel, m) && config.duel.waitingOn(m.data).includes(playerId),
  );
  return at === -1 ? null : at;
}

export function submitDuel(
  ctx: Ctx,
  playerId: string,
  answer: Answer,
  index?: number,
): GameError | null {
  const { s } = ctx;
  const mine = s.duels.flatMap((duel, i) => (duelWriters(s, duel).includes(playerId) ? [i] : []));
  const at = index ?? duelTurn(ctx.config, s, playerId) ?? mine[0];
  if (at === undefined || !mine.includes(at)) {
    return err('not_your_turn', theme.errors.notYourTurnToWrite);
  }
  const error = ctx.config.duel.submit(s.duelMissions[at]!.data, playerId, answer, ctx.rng);
  if (error) return error;
  if (writingDone(ctx)) startDuelVote(ctx);
  return null;
}

export function expireDuelWriting(ctx: Ctx): void {
  const { duel } = ctx.config;
  for (const m of ctx.s.duelMissions) {
    if (isWriting(duel, m)) duel.expire(m.data, ctx.rng);
  }
  startDuelVote(ctx);
}

/**
 * Applies one change to the running mission, then starts the next stage's timer or settles the
 * mission. `change` returns an error without having changed anything.
 */
export function stepMission(
  ctx: Ctx,
  change: (module: AnyMission, data: unknown) => GameError | null | void,
): GameError | null {
  const mission = ctx.s.mission!;
  const module = missionModule(ctx, mission.moduleId);
  const before = module.timer(mission.data)?.id;
  const error = change(module, mission.data);
  if (error) return error;
  const after = module.timer(mission.data);
  if (!after) {
    if (ctx.s.phase === 'duel') finishDuel(ctx, module);
    else finishMission(ctx, module);
  } else if (after.id !== before) {
    startTimer(ctx.s, after.durationMs);
  }
  return null;
}

/** 10, 7, 5 for the podium, 2 for anyone else who sent something, 0 for silence. */
export function payMission(ctx: Ctx, module: AnyMission, data: unknown): Payout[] {
  const { s } = ctx;
  const result: MissionResult = module.tally(data);
  const places = module.placement(data);
  const payouts = result.entries.map((entry) => {
    const c = contestant(s, entry.entrantId);
    const rank = places.find((p) => p.entrantId === entry.entrantId)?.rank ?? null;
    const base = !entry.submitted ? 0 : (rank && PAYOUTS[rank - 1]) || PARTICIPATION;
    const doubled = base > 0 && c.doubleDown;
    const amount = base * s.payoutMultiplier * (doubled ? 2 : 1);
    if (doubled) c.doubleDown = false;
    c.chronons += amount;
    return { contestantId: c.id, rank: entry.submitted ? rank : null, amount, doubled };
  });
  addStats(s, result);
  return payouts;
}

function addStats(s: TimecrewState, result: MissionResult): void {
  for (const entry of result.entries) {
    const { stats } = contestant(s, entry.entrantId);
    stats.votes += entry.votes;
    stats.brain += entry.brain;
    stats.fooled += entry.fooled;
  }
}

function finishMission(ctx: Ctx, module: AnyMission): void {
  const { s } = ctx;
  const { data } = s.mission!;
  const payouts = payMission(ctx, module, data);
  s.lastResult = { missionId: module.id, result: module.tally(data), payouts };
  emit(ctx, { type: 'missionPaid', missionId: module.id, payouts });
  s.mission = null;
  startDuels(ctx);
}

function finishDuel(ctx: Ctx, module: AnyMission): void {
  const { s } = ctx;
  const { data } = s.mission!;
  const duel = s.duels[s.duelIndex]!;
  const first = module.placement(data).filter((p) => p.rank === 1);
  const winnerId = first.length === 1 ? first[0]!.entrantId : null;
  let amount = 0;
  if (winnerId) {
    const winner = contestant(s, winnerId);
    const loserId = winnerId === duel.challengerId ? duel.targetId : duel.challengerId;
    amount = take(contestant(s, loserId), DUEL_STAKE);
    winner.chronons += amount;
    winner.stats.duelsWon += 1;
  }
  addStats(s, module.tally(data));
  emit(ctx, { type: 'duelResolved', ...duel, winnerId, amount });
  s.mission = null;
  s.duelIndex += 1;
  startDuelVote(ctx);
}
