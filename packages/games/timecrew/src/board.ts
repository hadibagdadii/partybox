import type { Rng } from '@partybox/shared';
import { ERAS, type Era, type SpaceType } from './ids.js';

export interface Space {
  /** Stable: `<era>-<n>`, or `<era>-s1` on a shortcut. */
  id: string;
  era: Era;
  type: SpaceType;
  /** Where a pawn can go from here. Two entries make a fork; the first is the long way. */
  next: string[];
  shortcut: boolean;
}

const C = 'chronon';
const G = 'glitch';
const W = 'wormhole';
const S = 'shop';
const P = 'paradox';
const D = 'duel';
const U = 'gus';

/** Space types along each era, and the type of its shortcut space if it forks. */
const LAYOUT: Record<Era, { main: SpaceType[]; shortcut?: SpaceType }> = {
  dinosaur: { main: [C, C, G, U, C, S, D, W] },
  egypt: { main: [C, S, C, W, C, D, U], shortcut: G },
  baghdad: { main: [C, D, C, G, S, C, U, W] },
  medieval: { main: [C, G, C, D, P, C, S, U] },
  wildwest: { main: [C, D, C, G, C, S, W], shortcut: G },
  future: { main: [C, C, W, C, P, C, U, G] },
};

/** A shortcut leaves after this space (1-based) and rejoins at `REJOIN`. */
const FORK_AT = 3;
const REJOIN = 7;

function build(): Space[] {
  const spaces: Space[] = [];
  ERAS.forEach((era, e) => {
    const { main, shortcut } = LAYOUT[era];
    const following = ERAS[(e + 1) % ERAS.length] as Era;
    main.forEach((type, i) => {
      const n = i + 1;
      const next = [n === main.length ? `${following}-1` : `${era}-${n + 1}`];
      if (shortcut && n === FORK_AT) next.push(`${era}-s1`);
      spaces.push({ id: `${era}-${n}`, era, type, next, shortcut: false });
    });
    if (shortcut) {
      const next = [`${era}-${REJOIN}`];
      spaces.push({ id: `${era}-s1`, era, type: shortcut, next, shortcut: true });
    }
  });
  return spaces;
}

export const BOARD: readonly Space[] = build();
const byId = new Map(BOARD.map((s) => [s.id, s]));

export const START_SPACE = 'dinosaur-1';

export function spaceAt(id: string): Space {
  const space = byId.get(id);
  if (!space) throw new Error(`no space ${id}`);
  return space;
}

/** The era's spaces in order, shortcut excluded. */
export const mainSpaces = (era: Era): readonly Space[] =>
  BOARD.filter((s) => s.era === era && !s.shortcut);

export const randomSpaceIn = (era: Era, rng: Rng): string => {
  const spaces = mainSpaces(era);
  return (spaces[rng.int(spaces.length)] as Space).id;
};

export const randomOtherEra = (era: Era, rng: Rng): Era => {
  const others = ERAS.filter((e) => e !== era);
  return others[rng.int(others.length)] as Era;
};

/** One step back, along the long way where two paths meet. */
export function previousSpace(id: string): string {
  const before = BOARD.filter((s) => s.next.includes(id));
  return (before.find((s) => !s.shortcut) ?? (before[0] as Space)).id;
}

/** The matching space of another era: same position, or the shortcut's neighbor on the long way. */
export function sameSpotIn(id: string, era: Era): string {
  const from = spaceAt(id);
  const index = from.shortcut ? FORK_AT : mainSpaces(from.era).findIndex((s) => s.id === id);
  const target = mainSpaces(era);
  return (target[Math.min(index, target.length - 1)] as Space).id;
}
