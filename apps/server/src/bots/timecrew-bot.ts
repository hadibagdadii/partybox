/**
 * Time Repair Crew dev bots. They see only their own phone, so on brain missions they guess and
 * often get it wrong.
 */
import type { Rng } from '@partybox/shared';
import { theme, type ClientAction, type TimecrewPlayerView } from '@partybox/timecrew';
import type { BotStrategy } from './strategy.js';

export const BOOST_CHANCE = 0.5;
export const BUY_CHANCE = 0.6;
export const ITEM_CHANCE = 0.5;

const roll = (rng: Rng, chance: number) => rng.int(10_000) < chance * 10_000;
const pick = <T>(rng: Rng, items: readonly T[]): T => items[rng.int(items.length)] as T;

function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

type Of<T extends ClientAction['type']> = Extract<ClientAction, { type: T }>;

/** A random full ballot from the bot's own allowed choices, which never include its own answer. */
function ballot(view: TimecrewPlayerView, rng: Rng): string[] {
  const choices = (view.missionPrivate?.choices ?? []) as (
    string | { answerIds: string[]; max: number }
  )[];
  // Fake History offers one flat list; creative ballots one entry per matchup or grid.
  if (choices.every((c) => typeof c === 'string')) {
    return choices.length > 0 ? [pick(rng, choices as string[])] : [];
  }
  return (choices as { answerIds: string[]; max: number }[]).flatMap((group) =>
    shuffled(rng, group.answerIds).slice(0, group.max),
  );
}

/** Uses an item some of the time, otherwise passes. */
function maybe(actions: ClientAction[], chance: number, rng: Rng): ClientAction {
  const pass = actions.find((a) => a.type === 'pass');
  const others = actions.filter((a) => a.type !== 'pass');
  if (!pass) return pick(rng, actions);
  return others.length > 0 && roll(rng, chance) ? pick(rng, others) : pass;
}

function answer(view: TimecrewPlayerView, action: Of<'submit'>, rng: Rng): ClientAction {
  switch (action.answer.kind) {
    case 'text':
      return { ...action, answer: { kind: 'text', text: pick(rng, theme.botAnswers) } };
    case 'number': {
      const unit = (view.mission?.view.puzzle as { unit?: string } | undefined)?.unit ?? '';
      const value = /year/i.test(unit) ? 500 + rng.int(1500) : 1 + rng.int(1000);
      return { ...action, answer: { kind: 'number', value } };
    }
    case 'order':
      return { ...action, answer: { kind: 'order', ids: shuffled(rng, action.answer.ids) } };
    case 'choices':
      return action;
  }
}

export function planTurn(
  view: TimecrewPlayerView,
  actions: ClientAction[],
  rng: Rng,
): ClientAction {
  if (view.phase === 'boost') return maybe(actions, BOOST_CHANCE, rng);
  if (view.phase === 'repair') return maybe(actions, ITEM_CHANCE, rng);
  if (view.phase === 'choices') return maybe(actions, BUY_CHANCE, rng);
  const first = actions[0]!;
  switch (first.type) {
    case 'vote':
      return { type: 'vote', answerIds: ballot(view, rng), final: true };
    case 'crewPick': {
      // Rules allow picking your own; bots never vote for themselves anyway.
      const candidates = (view.missionPrivate?.candidates ?? []) as {
        id: string;
        mine: boolean;
      }[];
      const others = candidates.filter((c) => !c.mine);
      return others.length > 0
        ? { type: 'crewPick', answerId: pick(rng, others).id }
        : pick(rng, actions);
    }
    case 'submit': {
      const chosen = pick(rng, actions) as Of<'submit'>;
      return answer(view, chosen, rng);
    }
    default:
      return pick(rng, actions);
  }
}

export const timecrewBot: BotStrategy = {
  turn: (view, actions, rng) =>
    planTurn(view as TimecrewPlayerView, actions as ClientAction[], rng),
};
