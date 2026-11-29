/** Runs missions and duels inside the round: timers, payouts, and duel stakes. */
import type { GameError } from '@partybox/shared';
import { spaceAt } from '../board.js';
import { contestant, emit, enter, rollerOf, startTimer, take, type Ctx } from '../ctx.js';
import { selectPrompt } from '../prompts/select.js';
import { startRepair } from '../repair.js';
import { DUEL_STAKE, PARTICIPATION, PAYOUTS } from '../rules.js';
import type { Payout, TimecrewState } from '../state.js';
import { chooseMission } from './schedule.js';
import type { AnyMission, MissionContext, MissionEntrant, MissionResult } from './types.js';

export function missionModule(ctx: Pick<Ctx, 'config'>, id: string): AnyMission {
  const found = [...ctx.config.missions, ctx.config.duel].find((m) => m.id === id);
  if (!found) throw new Error(`no mission ${id}`);
  return found;
}

function launch(
  ctx: Ctx,
  module: AnyMission,
  entrants: MissionEntrant[],
  voters: MissionContext['voters'],
): void {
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
  s.mission = { moduleId: module.id, promptId: prompt.id, data };
}

const voterList = (s: TimecrewState) =>
  s.players.map((p) => ({ playerId: p.id, entrantId: p.contestantId }));

export function startMission(ctx: Ctx): void {
  const { s } = ctx;
  const module = chooseMission(ctx.config.missions, s.missionHistory, ctx.rng);
  s.missionHistory.push(module.id);
  launch(
    ctx,
    module,
    s.contestants.map((c) => ({ id: c.id, memberIds: [...c.memberIds] })),
    voterList(s),
  );
  emit(ctx, { type: 'missionStarted', missionId: module.id });
  enter(s, 'mission', module.timer(s.mission!.data)!.durationMs);
}

/** Starts the next queued duel, or moves on to repairs when there are none left. */
export function startDuel(ctx: Ctx): void {
  const { s } = ctx;
  const duel = s.duels[s.duelIndex];
  if (!duel) return startRepair(ctx);
  const duelists = [duel.challengerId, duel.targetId];
  const module = ctx.config.duel;
  launch(
    ctx,
    module,
    duelists.map((id) => ({ id, memberIds: [rollerOf(s, contestant(s, id))] })),
    voterList(s).filter((v) => !duelists.includes(v.entrantId)),
  );
  emit(ctx, { type: 'duelStarted', ...duel });
  enter(s, 'duel', module.timer(s.mission!.data)!.durationMs);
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
  startDuel(ctx);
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
  startDuel(ctx);
}
