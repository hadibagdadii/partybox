import { createRng } from '@partybox/shared';
import { describe, expect, it } from 'vitest';
import { shown } from './filter.js';
import { ERAS, MISSION_IDS, TONES, type Tone } from './ids.js';
import { rotationMissions, showdownDuel } from './missions/index.js';
import { starterPrompts as prompts } from './prompts/index.js';
import { promptSchema } from './prompts/schemas.js';
import { promptPool, selectPrompt, type PromptQuery } from './prompts/select.js';
import type { Prompt } from './prompts/types.js';
import { MAX_DUELS, TIER_SHARES } from './rules.js';
import { theme } from './theme.js';

const of = (game: string) => prompts.filter((p) => p.game === game);
const family = prompts.filter((p) => p.tier === 'family');

/** Words that carry no idea of their own, the stock openings of each mini game included. */
const FILLER = new Set(
  (
    'a an the to of for in on at with and or is are was be your you it its that this what how ' +
    'many much about did do does year write name explain review pitch invention plus breaking ' +
    'next headline one star put these order earliest first real remix edition belong not'
  ).split(' '),
);

/** The ideas in a line: case, punctuation, plurals and filler aside. */
function words(text: string): Set<string> {
  const all = text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== '');
  const kept = all.filter((w) => !FILLER.has(w)).map((w) => w.replace(/(?<=\w{3})s$/, ''));
  return new Set(kept.length > 0 ? kept : all);
}

function overlap(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/** Pairs of entries whose words are the same or nearly so. */
function nearDuplicates(entries: { id: string; text: string }[], limit: number): string[] {
  const sets = entries.map((e) => ({ ...e, words: words(e.text) }));
  const found: string[] = [];
  sets.forEach((a, i) => {
    for (const b of sets.slice(i + 1)) {
      if (overlap(a.words, b.words) >= limit) {
        found.push(`${a.id} "${a.text}" ~ ${b.id} "${b.text}"`);
      }
    }
  });
  return found;
}

const statementsOf = (p: Prompt) =>
  (p.answer as { statements: { text: string; real: boolean }[] }).statements;
const labelsOf = (p: Prompt) =>
  (p.answer as { items: { label: string }[] }).items.map((item) => item.label);
const thingsOf = (p: Prompt) => (p.answer as { things: string[] }).things;

/** Every string a prompt can put on a screen. */
const strings = (value: unknown): string[] => {
  if (typeof value === 'string') return [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(strings);
};

describe('prompt data', () => {
  it.each(MISSION_IDS)('is valid for %s', (game) => {
    for (const p of of(game)) {
      const result = promptSchema.safeParse(p);
      expect(result.success, `${p.id}: ${result.error?.message}`).toBe(true);
    }
  });

  it('has unique ids', () => {
    const ids = prompts.map((p) => p.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it('has answer data each mission accepts', () => {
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

  it('keeps Family and Cheeky free of anything the profanity filter would mask', () => {
    for (const p of prompts.filter((p) => p.tier !== 'spicy')) {
      for (const text of [p.text, ...strings(p.answer)]) {
        expect(shown(text, 'family'), p.id).toBe(text);
      }
    }
  });

  it('leaves a blank to fill and never prints the answer in Fake History', () => {
    for (const p of of('fakeHistory')) {
      const answer = p.answer as string;
      expect(p.text.split('____'), p.id).toHaveLength(2);
      expect(p.text.toLowerCase(), p.id).not.toMatch(new RegExp(`\\b${answer}\\b`));
      // Options are shown in sentence case, so a capital would be lost.
      expect(answer, p.id).toBe(answer.toLowerCase());
    }
  });

  it('mixes real and fake in every Real or Remix set', () => {
    for (const p of of('realOrRemix')) {
      expect(new Set(statementsOf(p).map((s) => s.real)).size, p.id).toBe(2);
    }
  });

  it('never repeats a thing inside one scene or timeline', () => {
    for (const p of of('anachronismHunt')) {
      expect(new Set(thingsOf(p)).size, p.id).toBe(thingsOf(p).length);
    }
    for (const p of of('timelineSort')) expect(new Set(labelsOf(p)).size, p.id).toBe(4);
  });

  it('names every mini game', () => {
    expect(Object.keys(theme.missions)).toEqual([...MISSION_IDS]);
    expect([...rotationMissions, showdownDuel].map((m) => m.id).sort()).toEqual(
      [...MISSION_IDS].sort(),
    );
    expect(rotationMissions.filter((m) => m.family === 'creative')).toHaveLength(5);
    expect(rotationMissions.filter((m) => m.family === 'brain')).toHaveLength(4);
  });
});

describe('no duplicates', () => {
  it('among prompt texts', () => {
    expect(nearDuplicates([...prompts], 0.7)).toEqual([]);
  });

  it('among Real or Remix statements', () => {
    const all = of('realOrRemix').flatMap((p) =>
      statementsOf(p).map((s, i) => ({ id: `${p.id}#${i + 1}`, text: s.text })),
    );
    expect(nearDuplicates(all, 0.7)).toEqual([]);
  });

  it('among Timeline Sort sets: no two share three of their four items', () => {
    const sets = of('timelineSort');
    const found = sets.flatMap((a, i) =>
      sets
        .slice(i + 1)
        .filter((b) => labelsOf(a).filter((l) => labelsOf(b).includes(l)).length >= 3)
        .map((b) => `${a.id} ~ ${b.id}`),
    );
    expect(found).toEqual([]);
  });

  it('among Anachronism Hunt intruders', () => {
    const intruders = of('anachronismHunt').map((p) => ({
      id: p.id,
      text: thingsOf(p)[(p.answer as { intruder: number }).intruder]!,
    }));
    expect(nearDuplicates(intruders, 1)).toEqual([]);
  });
});

describe('coverage', () => {
  it.each([
    ['family', 400],
    ['cheeky', 300],
    ['spicy', 200],
  ])('has enough %s prompts', (tier, least) => {
    expect(prompts.filter((p) => p.tier === tier).length).toBeGreaterThanOrEqual(least);
  });

  it.each(MISSION_IDS)('has at least 15 Family prompts for %s', (game) => {
    expect(family.filter((p) => p.game === game).length).toBeGreaterThanOrEqual(15);
  });

  it.each(ERAS)('has at least 15 Family prompts in %s', (era) => {
    expect(family.filter((p) => p.era === era).length).toBeGreaterThanOrEqual(15);
  });

  it.each(MISSION_IDS)('never sends %s to another era for a prompt', (game) => {
    for (const era of ERAS) {
      const own = family.filter((p) => p.game === game && (p.era === era || p.era === 'any'));
      expect(own.length, era).toBeGreaterThanOrEqual(MAX_DUELS);
    }
  });
});

describe('tier stacking', () => {
  const allowed: Record<Tone, Tone[]> = {
    family: ['family'],
    cheeky: ['family', 'cheeky'],
    spicy: ['family', 'cheeky', 'spicy'],
  };

  it.each(TONES)('draws exactly its own tier and milder in %s games', (tone) => {
    for (const game of MISSION_IDS) {
      for (const era of ERAS) {
        const pool = promptPool(prompts, { game, era, tone });
        expect(new Set(pool.map((p) => p.tier)), `${game} ${era}`).toEqual(new Set(allowed[tone]));
        expect(pool.every((p) => p.game === game && (p.era === era || p.era === 'any'))).toBe(true);
      }
    }
  });

  it.each(TONES)('weights the tiers in %s games', (tone) => {
    const rng = createRng(7);
    const draws = 20_000;
    const seen: Record<Tone, number> = { family: 0, cheeky: 0, spicy: 0 };
    for (let i = 0; i < draws; i++) {
      const query: PromptQuery = { game: 'explainItTo', era: 'egypt', tone, used: [] };
      seen[selectPrompt(prompts, query, rng).prompt.tier] += 1;
    }
    for (const tier of TONES) {
      const share = (100 * seen[tier]) / draws;
      expect(Math.abs(share - (TIER_SHARES[tone][tier] ?? 0)), tier).toBeLessThan(1.5);
    }
  });

  const one = (tier: Tone): Prompt => ({
    id: tier,
    game: 'g',
    era: 'any',
    tier,
    text: tier,
  });
  const three = TONES.map(one);
  const draw = (tone: Tone, used: string[], seed: number) =>
    selectPrompt(three, { game: 'g', era: 'egypt', tone, used }, createRng(seed));
  const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

  it('falls back to the next milder tier when one is used up', () => {
    // With Spicy gone, its draws go to Cheeky; Family keeps only its own share.
    const drawn = seeds.map((seed) => draw('spicy', ['spicy'], seed).prompt.tier);
    expect(drawn.filter((t) => t === 'cheeky').length).toBeGreaterThan(30);
    expect(drawn).not.toContain('spicy');
    for (const seed of seeds) {
      expect(draw('spicy', ['spicy', 'cheeky'], seed).prompt.tier).toBe('family');
    }
  });

  it('takes the nearest stronger tier rather than repeat', () => {
    for (const seed of seeds) {
      expect(draw('spicy', ['family'], seed).prompt.tier).not.toBe('family');
      expect(draw('spicy', ['family', 'cheeky'], seed).prompt.tier).toBe('spicy');
      expect(draw('cheeky', ['family'], seed).prompt.tier).toBe('cheeky');
    }
  });

  it('starts over once every allowed prompt is used, never above the tone', () => {
    for (const seed of seeds) {
      const next = draw('cheeky', ['family', 'cheeky', 'other'], seed);
      expect(next.prompt.tier).not.toBe('spicy');
      expect(next.used).toEqual(['other', next.prompt.id]);
    }
  });
});

describe('no repeats', () => {
  it.each(TONES)('gives every prompt of a pool once before any repeats, %s', (tone) => {
    const rng = createRng(3);
    for (const game of MISSION_IDS) {
      const query = { game, era: 'medieval', tone } as const;
      const pool = promptPool(prompts, query).map((p) => p.id);
      let used: string[] = [];
      const seen: string[] = [];
      for (let i = 0; i < pool.length; i++) {
        const next = selectPrompt(prompts, { ...query, used }, rng);
        used = next.used;
        seen.push(next.prompt.id);
      }
      expect([...seen].sort(), game).toEqual([...pool].sort());
      const again = selectPrompt(prompts, { ...query, used }, rng);
      expect(again.used).toEqual([again.prompt.id]);
    }
  });
});
