import { describe, expect, it } from 'vitest';
import { BOARD, START_SPACE, mainSpaces, previousSpace, sameSpotIn, spaceAt } from './board.js';
import { ERAS, SPACE_TYPES } from './ids.js';

describe('board', () => {
  it('has 48 spaces, eight to each of six eras, with unique stable ids', () => {
    expect(BOARD).toHaveLength(48);
    expect(new Set(BOARD.map((s) => s.id)).size).toBe(48);
    for (const era of ERAS) expect(BOARD.filter((s) => s.era === era)).toHaveLength(8);
    expect(START_SPACE).toBe('dinosaur-1');
    // Ids are part of saved games and animations: changing one is a breaking change.
    expect(BOARD.map((s) => s.id)).toMatchSnapshot();
  });

  it('mixes space types as close to the design percentages as 48 allows', () => {
    const count = Object.fromEntries(
      SPACE_TYPES.map((t) => [t, BOARD.filter((s) => s.type === t).length]),
    );
    expect(count).toEqual({
      chronon: 19,
      glitch: 7,
      wormhole: 5,
      shop: 5,
      paradox: 2,
      duel: 5,
      gus: 5,
    });
  });

  it('is a loop with two shortcut forks that rejoin', () => {
    const forks = BOARD.filter((s) => s.next.length > 1);
    expect(forks.map((s) => s.id)).toEqual(['egypt-3', 'wildwest-3']);
    expect(spaceAt('egypt-3').next).toEqual(['egypt-4', 'egypt-s1']);
    expect(spaceAt('egypt-s1').next).toEqual(['egypt-7']);
    expect(spaceAt('future-8').next).toEqual(['dinosaur-1']);
    // Every space is reachable from the start, and every space leads somewhere real.
    const seen = new Set<string>();
    const queue = [START_SPACE];
    while (queue.length > 0) {
      const id = queue.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(...spaceAt(id).next);
    }
    expect(seen.size).toBe(48);
  });

  it('steps back along the long way and maps spots across eras', () => {
    expect(previousSpace('dinosaur-1')).toBe('future-8');
    expect(previousSpace('egypt-7')).toBe('egypt-6');
    expect(previousSpace('egypt-s1')).toBe('egypt-3');
    expect(sameSpotIn('dinosaur-2', 'future')).toBe('future-2');
    expect(sameSpotIn('dinosaur-8', 'egypt')).toBe('egypt-7');
    expect(sameSpotIn('egypt-s1', 'baghdad')).toBe('baghdad-4');
    expect(mainSpaces('egypt')).toHaveLength(7);
    expect(() => spaceAt('nowhere')).toThrow();
  });
});
