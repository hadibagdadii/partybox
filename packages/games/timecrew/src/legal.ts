import type { ClientAction } from './actions.js';
import { spaceAt } from './board.js';
import { contestant, rollerOf, type EngineConfig } from './ctx.js';
import { ERAS } from './ids.js';
import { itemTargets } from './items.js';
import { atFork, moverOf, usableBoosts } from './jump.js';
import { duelTurn, isWriting, missionModule } from './missions/run.js';
import { playableItems } from './repair.js';
import { shopOffers } from './spaces.js';
import type { TimecrewState } from './state.js';

const rollers = (s: TimecrewState, contestantIds: string[]): string[] =>
  contestantIds.map((id) => rollerOf(s, contestant(s, id)));

/** Players the game is waiting on. Empty during displays, which only the clock moves. */
export function waitingOn(config: EngineConfig, s: TimecrewState): string[] {
  switch (s.phase) {
    case 'roll':
      return rollers(
        s,
        s.movers.filter((m) => m.value === null).map((m) => m.contestantId),
      );
    case 'boost':
      return rollers(
        s,
        s.movers
          .filter((m) => usableBoosts(contestant(s, m.contestantId), m).length > 0)
          .map((m) => m.contestantId),
      );
    case 'forks':
      return rollers(
        s,
        s.movers.filter((m) => atFork(s, m) && m.choice === null).map((m) => m.contestantId),
      );
    case 'choices':
      return rollers(
        s,
        s.choices.filter((c) => !c.done).map((c) => c.contestantId),
      );
    case 'duelWrite':
      return [
        ...new Set(
          s.duelMissions
            .filter((m) => isWriting(config.duel, m))
            .flatMap((m) => config.duel.waitingOn(m.data)),
        ),
      ];
    case 'mission':
    case 'duel': {
      const mission = s.mission!;
      return missionModule({ config }, mission.moduleId).waitingOn(mission.data);
    }
    case 'repair':
      return rollers(
        s,
        s.contestants.filter((c) => playableItems(s, c).length > 0).map((c) => c.id),
      );
    case 'paradox':
    case 'resolve':
    case 'audit':
    case 'over':
      return [];
  }
}

/** Every action `playerId` may send right now. */
export function legalActions(
  config: EngineConfig,
  s: TimecrewState,
  playerId: string,
): ClientAction[] {
  const player = s.players.find((p) => p.id === playerId);
  if (!player || !waitingOn(config, s).includes(playerId)) return [];
  if (s.phase === 'mission' || s.phase === 'duel') {
    const mission = s.mission!;
    return missionModule({ config }, mission.moduleId).legalActions(mission.data, playerId);
  }
  if (s.phase === 'duelWrite') {
    const at = duelTurn(config, s, playerId)!;
    return config.duel
      .legalActions(s.duelMissions[at]!.data, playerId)
      .map((a) => (a.type === 'submit' ? { ...a, duel: at } : a));
  }
  const c = contestant(s, player.contestantId);
  const mover = moverOf(s, c.id);
  switch (s.phase) {
    case 'roll':
      return [{ type: 'roll' }];
    case 'boost':
      return [
        ...usableBoosts(c, mover!).map((item) => ({ type: 'useBoost', item }) as const),
        { type: 'pass' },
      ];
    case 'forks':
      return spaceAt(c.spaceId).next.map((spaceId) => ({ type: 'chooseFork', spaceId }));
    case 'choices': {
      const choice = s.choices.find((ch) => ch.contestantId === c.id)!;
      if (choice.kind === 'shop') {
        return [
          ...shopOffers(s, c).map((item) => ({ type: 'buy', item }) as const),
          { type: 'pass' },
        ];
      }
      return s.contestants
        .filter((o) => o.id !== c.id)
        .map((o) => ({ type: 'challenge', targetId: o.id }));
    }
    case 'repair': {
      const uses = playableItems(s, c).flatMap((item): ClientAction[] => {
        if (item === 'doubleDown') return [{ type: 'useItem', item }];
        if (item === 'butterflyNet') {
          return ERAS.map((era) => ({ type: 'useItem', item, era }));
        }
        return itemTargets(s, c, item).map((targetId) => ({ type: 'useItem', item, targetId }));
      });
      return [...uses, { type: 'pass' }];
    }
    default:
      return [];
  }
}
