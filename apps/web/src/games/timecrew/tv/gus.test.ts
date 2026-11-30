import type { TimecrewHostView } from '@partybox/timecrew/client';
import { theme, type GusLine } from '@partybox/timecrew/client';
import { playStates, timecrewModule } from '@partybox/timecrew/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { herald, type Speaker } from '../../../lib/herald';
import { gusCue, speak } from './gus-lines';
import { GusQueue, MAX_WAITING, STALE_MS, lineMs } from './gus-queue';
import { VariantBag } from './gus-variety';
import { GusHerald } from './herald';
import { Spotlight } from './spotlight';
import { tvSounds, type Synth } from './sound';

const L = theme.gusLines;
const FREQUENT: [string, readonly GusLine[]][] = [
  ['rollHigh', L.rollHigh],
  ['rollLow', L.rollLow],
  ['rollMixed', L.rollMixed],
  ['chronon', L.chronon],
  ['glitch', L.glitch],
  ['wormhole', L.wormhole],
  ['shop', L.shop],
  ['paradox', L.paradox],
  ['duel', L.duel],
  ['gus', L.gus],
  ['revealCreative', L.revealCreative],
  ['revealFakeHistory', L.revealFakeHistory],
  ['revealBrain', L.revealBrain],
  ['revealDuel', L.revealDuel],
  ['tokenBought', L.tokenBought],
  ['cantAfford', L.cantAfford],
  ...Object.entries(L.missionIntro).map(([k, v]): [string, readonly GusLine[]] => [
    `intro.${k}`,
    v,
  ]),
];
const RARE: [string, readonly GusLine[]][] = [
  ...Object.entries(L.paradoxEvent).map(([k, v]): [string, readonly GusLine[]] => [
    `paradox.${k}`,
    v,
  ]),
  ...Object.entries(L.award).map(([k, v]): [string, readonly GusLine[]] => [`award.${k}`, v]),
  ['auditStart', L.auditStart],
  ['drumroll', L.drumroll],
  ['reboot', L.reboot],
  ['director', L.director],
];
const MOODS = ['bored', 'smug', 'panicked', 'proud'];
/** A long realistic context: four names would read as "Four interns"; one long name is worse. */
const LONG = { who: 'Bartholomew-Jones', n: 1, extra: theme.gusCards.payday.text };

describe("GUS's lines", () => {
  it.each(FREQUENT)('%s has at least six short variants with a mood', (_, lines) => {
    expect(lines.length).toBeGreaterThanOrEqual(6);
    const texts = lines.map((l) => l.say(LONG));
    expect(new Set(texts).size).toBe(lines.length);
    for (const l of lines) {
      expect(MOODS).toContain(l.mood);
      expect(l.say({ who: 'Ada', n: 1, extra: '6' }).length).toBeLessThanOrEqual(90);
    }
  });

  it.each(RARE)('%s has two or three variants', (_, lines) => {
    expect(lines.length).toBeGreaterThanOrEqual(2);
    for (const l of lines) {
      expect(MOODS).toContain(l.mood);
      expect(l.say({ who: 'Ada', n: 1, extra: '' }).length).toBeLessThanOrEqual(90);
    }
  });

  it('says "Four interns" for a batch of four', () => {
    expect(theme.tv.who(['A', 'B', 'C', 'D'])).toBe('Four interns');
    expect(theme.tv.who(['A', 'B'])).toBe('A and B');
  });
});

describe('variety', () => {
  it('uses up a category before repeating, then starts a fresh shuffle', () => {
    const bag = new VariantBag('ABCD');
    const first = Array.from({ length: 6 }, () => bag.draw('glitch', 6, 1));
    expect(new Set(first).size).toBe(6);
    const second = Array.from({ length: 6 }, () => bag.draw('glitch', 6, 3));
    expect(new Set(second).size).toBe(6);
    expect(second[0]).not.toBe(first[5]);
  });

  it('is the same for the same room, and differs between rooms', () => {
    const draw = (code: string) => {
      const bag = new VariantBag(code);
      return Array.from({ length: 12 }, (_, i) => bag.draw('wormhole', 6, 1 + Math.floor(i / 3)));
    };
    expect(draw('ABCD')).toEqual(draw('ABCD'));
    const others = ['WXYZ', 'QRST', 'MNOP'].map(draw);
    expect(others.some((o) => JSON.stringify(o) !== JSON.stringify(draw('ABCD')))).toBe(true);
  });

  it.each([4, 11, 19])(
    'never repeats a line in a %i-player game before its set is used up',
    (n) => {
      const bag = new VariantBag('GAME');
      const heard = new Map<string, string[]>();
      let prev: TimecrewHostView | null = null;
      let lines = 0;
      for (const s of playStates({
        players: n,
        mode: n >= 6 ? 'crews' : 'solo',
        seed: n,
        rounds: 8,
      })) {
        const view = timecrewModule.getHostView(s);
        const cue = gusCue(prev, view);
        prev = view;
        if (!cue) continue;
        lines += 1;
        const said = speak(cue, bag, view.round).text;
        const before = heard.get(cue.category) ?? [];
        const cycle = before.slice(before.length - (before.length % cue.lines.length));
        expect(cycle, cue.category).not.toContain(said);
        heard.set(cue.category, [...before, said]);
      }
      expect(lines).toBeGreaterThan(20);
    },
  );
});

/** A board batch: several space results at once. */
function batchOf(
  view: TimecrewHostView,
  space: 'wormhole' | 'glitch',
  ids: string[],
): TimecrewHostView {
  return {
    ...view,
    log: [
      ...view.log,
      ...ids.map((id) => ({ type: 'moved' as const, contestantId: id, roll: 3, path: [] })),
      { type: 'batch' as const, space, results: ids.map((contestantId) => ({ contestantId })) },
      { type: 'batch' as const, space: 'chronon' as const, results: [{ contestantId: ids[0]! }] },
    ],
  };
}

describe('pacing', () => {
  const someView = (): TimecrewHostView => {
    for (const s of playStates({ players: 6, mode: 'solo', seed: 3, rounds: 1 })) {
      const v = timecrewModule.getHostView(s);
      if (v.phase === 'roll') return { ...v, log: [] };
    }
    throw new Error('no roll');
  };

  it('says one line per batch, summing up the loudest kind', () => {
    const view = someView();
    const ids = view.contestants.slice(0, 4).map((c) => c.id);
    const cue = gusCue(view, batchOf(view, 'wormhole', ids))!;
    expect(cue.category).toBe('wormhole');
    expect(cue.ctx.n).toBe(4);
    expect(cue.ctx.who).toBe('Four interns');
    expect(L.wormhole[0]!.say(cue.ctx)).toBe('Four interns hit Wormholes. Enjoy the nausea.');
  });

  it('keeps at most two lines waiting, dropping the oldest', () => {
    let t = 0;
    const slot = new Spotlight(() => t);
    const said: string[] = [];
    const q = new GusQueue(
      slot,
      (text) => said.push(text),
      () => t,
    );
    for (let i = 1; i <= 5; i++) q.push({ text: `line ${i}`, mood: 'bored' });
    expect(said).toEqual(['line 1']);
    expect(q.pending().map((l) => l.text)).toEqual(['line 4', 'line 5']);
    expect(q.pending().length).toBeLessThanOrEqual(MAX_WAITING);
    t += lineMs('line 1');
    q.advance();
    expect(said).toEqual(['line 1', 'line 4']);
  });

  it('drops a line that waited too long', () => {
    let t = 0;
    const slot = new Spotlight(() => t);
    const said: string[] = [];
    const q = new GusQueue(
      slot,
      (text) => said.push(text),
      () => t,
    );
    q.push({ text: 'first, and quite a long line indeed', mood: 'bored' });
    q.push({ text: 'stale', mood: 'bored' });
    t += Math.max(lineMs('first, and quite a long line indeed'), STALE_MS + 1);
    q.advance();
    expect(said).toEqual(['first, and quite a long line indeed']);
    expect(q.showing()).toBeNull();
  });

  it('never talks over a loud effect, and effects wait for him to finish', () => {
    let t = 0;
    const slot = new Spotlight(() => t);
    const said: string[] = [];
    const q = new GusQueue(
      slot,
      (text) => said.push(text),
      () => t,
    );
    slot.request('stamp', 1000);
    expect(slot.playing()).toBe('stamp');
    q.push({ text: 'reveal line', mood: 'smug' });
    expect(said).toEqual([]);
    expect(q.showing()).toBeNull();
    t = 1000;
    q.advance();
    expect(said).toEqual(['reveal line']);
    slot.request('next stamp', 500);
    expect(slot.playing()).toBeNull();
    t += lineMs('reveal line');
    slot.advance();
    expect(slot.playing()).toBe('next stamp');
  });

  it('shows as its caption exactly the line being said, muted or not', () => {
    let t = 0;
    const slot = new Spotlight(() => t);
    const said: string[] = [];
    const view = someView();
    const gus = new GusHerald(
      'CAPS',
      slot,
      (text) => said.push(text),
      () => t,
    );
    gus.see(view, 'CAPS');
    const ids = view.contestants.slice(0, 2).map((c) => c.id);
    gus.see(batchOf(view, 'glitch', ids), 'CAPS');
    expect(gus.get().caption).toBe(said[0]);
    expect(gus.get().mood).toBeTruthy();
    t += 20_000;
    gus.tick();
    expect(gus.get().caption).toBeNull();
  });
});

describe('silence until the enable tap', () => {
  afterEach(() => {
    herald.reset();
    tvSounds.reset();
  });

  it('speaks nothing and makes no sound before the tap, and both after it', () => {
    const spoken: string[] = [];
    const speaker: Speaker = {
      speak: (text, _v, done) => {
        spoken.push(text);
        done();
      },
      cancel: () => undefined,
      voices: () => [],
      onVoicesChanged: () => () => undefined,
    };
    const played: string[] = [];
    const resume = vi.fn();
    const synth: Synth = { play: (s) => played.push(s), resume };
    herald.reset(speaker);
    tvSounds.reset(synth);
    const gus = new GusHerald('QUIET', new Spotlight());
    gus.say({ category: 'rollMixed', lines: L.rollMixed, ctx: { who: 'A', n: 1, extra: '' } }, 1);
    tvSounds.play('chime');
    expect(spoken).toEqual([]);
    expect(played).toEqual([]);
    expect(resume).not.toHaveBeenCalled();
    // The caption is on even while he can't speak.
    expect(gus.get().caption).toBeTruthy();

    herald.enable();
    expect(resume).toHaveBeenCalled();
    tvSounds.play('chime');
    expect(played).toEqual(['chime']);
    herald.say('hello');
    expect(spoken).toEqual(['hello']);

    tvSounds.setMuted(true);
    tvSounds.play('chime');
    expect(played).toEqual(['chime']);
    herald.setMuted(true);
    herald.say('quiet');
    expect(spoken).toEqual(['hello']);
    tvSounds.setMuted(false);
    herald.setMuted(false);
  });
});
