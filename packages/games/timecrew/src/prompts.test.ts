import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { ERAS, MISSION_IDS, TONES } from './ids.js';
import { rotationMissions, showdownDuel } from './missions/index.js';
import { starterPrompts } from './prompts/index.js';
import { promptPool } from './prompts/select.js';
import { MAX_DUELS } from './rules.js';
import { theme } from './theme.js';

const of = (game: string) => starterPrompts.filter((p) => p.game === game);

describe('starter prompts', () => {
  it('number 120, with unique ids, eras and tiers', () => {
    expect(starterPrompts).toHaveLength(120);
    expect(new Set(starterPrompts.map((p) => p.id)).size).toBe(120);
    for (const p of starterPrompts) {
      expect([...ERAS, 'any']).toContain(p.era);
      expect(TONES).toContain(p.tier);
      expect(MISSION_IDS).toContain(p.game);
    }
  });

  it.each(MISSION_IDS)('cover every era and tier for %s', (game) => {
    expect(of(game)).toHaveLength(game === 'showdown' ? 21 : 11);
    for (const era of ERAS) {
      expect(of(game).some((p) => p.era === era && p.tier === 'family')).toBe(true);
    }
    for (const tier of TONES) expect(of(game).some((p) => p.tier === tier)).toBe(true);
  });

  it('give every duel of a round its own prompt', () => {
    for (const era of ERAS) {
      const pool = promptPool(starterPrompts, { game: 'showdown', era, tone: 'family' });
      expect(pool.length).toBeGreaterThanOrEqual(MAX_DUELS);
    }
  });

  it('carry answer data each mission accepts', () => {
    for (const mission of [...rotationMissions, showdownDuel]) {
      for (const prompt of of(mission.id)) {
        expect(
          () =>
            mission.setup(prompt, [{ id: 'p0', memberIds: ['p0'] }], {
              voters: [],
              tone: 'spicy',
              rng: createRng(1),
            }),
          prompt.id,
        ).not.toThrow();
      }
    }
  });

  it('leave a blank to fill and never print the answer in Fake History', () => {
    for (const p of of('fakeHistory')) {
      expect(p.text).toContain('____');
      expect(p.text.toLowerCase()).not.toContain((p.answer as string).toLowerCase());
    }
  });

  it('mix real and fake in every Real or Remix set', () => {
    for (const p of of('realOrRemix')) {
      const { statements } = p.answer as { statements: { real: boolean }[] };
      expect(new Set(statements.map((s) => s.real)).size).toBe(2);
    }
  });

  it('name every mini game', () => {
    expect(Object.keys(theme.missions)).toEqual([...MISSION_IDS]);
    expect([...rotationMissions, showdownDuel].map((m) => m.id).sort()).toEqual(
      [...MISSION_IDS].sort(),
    );
    expect(rotationMissions.filter((m) => m.family === 'creative')).toHaveLength(5);
    expect(rotationMissions.filter((m) => m.family === 'brain')).toHaveLength(4);
  });
});
