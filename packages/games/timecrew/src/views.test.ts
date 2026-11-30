import { describe, expect, it } from 'vitest';
import { ROOM_ACTOR, actionSchema } from './actions.js';
import {
  AWARD_IDS,
  ERAS,
  GUS_CARDS,
  ITEM_IDS,
  MODES,
  PARADOX_EVENTS,
  PHASES,
  SPACE_TYPES,
  TONES,
} from './ids.js';
import { promptPool, selectPrompt } from './prompts/select.js';
import { placeholderPrompts } from './test-fixtures.js';
import { theme } from './theme.js';
import { createRng } from '@partybox/shared';
import {
  act,
  atMission,
  brainFixture,
  creative,
  edit,
  game,
  jumpTo,
  mixedGame,
  newGame,
  pid,
  stackRoll,
  timeout,
  until,
  write,
  writeAll,
} from './test-helpers.js';

const tv = (s: ReturnType<typeof newGame>, module = game) => JSON.stringify(module.getHostView(s));

describe('views', () => {
  it('keep rolls off the TV until pawns move', () => {
    const s = act(newGame(), pid(0), { type: 'roll' });
    expect(game.getHostView(s).movers[0]).toMatchObject({ rolled: true, roll: null });
    expect(game.getPlayerView(s, pid(0)).roll!.value).toBe(s.movers[0]!.value);
    expect(game.getPlayerView(s, pid(1)).roll!.value).toBeNull();
    const moved = jumpTo(newGame());
    expect(game.getHostView(moved).movers[0]!.roll).toBe(1);
  });

  it('show how many items someone holds, never which', () => {
    const s = stackRoll(newGame(), {
      setup: (d) => (d.contestants[0]!.items = ['butterflyNet', 'pickpocket']),
    });
    expect(game.getHostView(s).contestants[0]!.itemCount).toBe(2);
    expect(tv(s)).not.toContain('butterflyNet');
    expect(game.getPlayerView(s, pid(0)).items).toEqual(['butterflyNet', 'pickpocket']);
    expect(game.getPlayerView(s, pid(1)).items).toEqual([]);
  });

  it('keep shop and duel choices private until they resolve', () => {
    let s = timeout(
      jumpTo(newGame(), {
        land: { 0: 'egypt-2', 1: 'dinosaur-7' },
        setup: (d) => (d.contestants[0]!.chronons = 30),
      }),
    );
    s = act(s, pid(1), { type: 'challenge', targetId: pid(2) });
    expect(game.getHostView(s).duels).toEqual([]);
    expect(game.getHostView(s).choices).toEqual([
      { contestantId: pid(0), kind: 'shop', done: false },
      { contestantId: pid(1), kind: 'duel', done: true },
    ]);
    expect(game.getPlayerView(s, pid(1)).choice!.targetId).toBe(pid(2));
    expect(game.getPlayerView(s, pid(0)).choice!.targetId).toBeNull();
  });

  it('never show who wrote what, or anyone else their votes, before the tally', () => {
    const s = writeAll(atMission(4), () => 'same words');
    expect(tv(s)).not.toContain('entrantId');
    const answer = creative(s).answers[0]!;
    const voted = edit(s, (d) => {
      (d.mission!.data as ReturnType<typeof creative>).votes[pid(1)] = [answer.id];
    });
    expect(tv(voted)).toBe(tv(s));
    expect(game.getPlayerView(voted, pid(0)).missionPrivate!.votes).toEqual([]);
  });

  it('rank contestants by Fix Tokens, then chronons, sharing ties', () => {
    const s = edit(atMission(4), (d) => {
      d.contestants.forEach((c, i) => {
        c.tokens = i === 3 ? 2 : 1;
        c.chronons = i === 0 ? 9 : 5;
      });
    });
    expect(game.getHostView(s).contestants.map((c) => c.rank)).toEqual([2, 3, 3, 1]);
  });

  it('tell each phone which answers are its own, and nobody else', () => {
    const s = writeAll(atMission(4), () => 'same words');
    const answers = creative(s).answers;
    for (const a of answers) {
      const own = game.getPlayerView(s, a.playerId).missionPrivate!.ownIds as string[];
      expect(own).toContain(a.id);
      expect(own.every((id) => answers.find((b) => b.id === id)!.entrantId === a.entrantId)).toBe(
        true,
      );
    }
  });

  it('do not show answer text before the ballot', () => {
    const s = write(atMission(3), pid(0), 'secret words');
    expect(tv(s)).not.toContain('secret words');
    expect(game.getPlayerView(s, pid(0)).missionPrivate!.answer).toBe('secret words');
    expect(JSON.stringify(game.getPlayerView(s, pid(1)))).not.toContain('secret words');
  });

  it('do not show a correct answer before the reveal', () => {
    const at = until(
      edit(newGame(3, {}, 1, mixedGame), (d) => (d.missionHistory = ['placeholder'])),
      'mission',
      mixedGame,
    );
    const s = edit(at, (d) => {
      (d.mission!.data as { secret: number }).secret = 424242;
    });
    expect(tv(s, mixedGame)).not.toContain('424242');
    expect(JSON.stringify(mixedGame.getPlayerView(s, pid(0)))).not.toContain('424242');
    expect(tv(timeout(s, 99, mixedGame), mixedGame)).toContain('424242');
    expect(brainFixture.family).toBe('brain');
  });

  it('give strangers the public view only', () => {
    const view = game.getPlayerView(newGame(), 'stranger');
    expect(view).toMatchObject({ you: null, items: [], legalActions: [] });
  });
});

describe('legalActions and waitingOn', () => {
  it('offer only actions that work, to exactly the players waited on', () => {
    let s = newGame(8, { rounds: 8 }, 3);
    for (let step = 0; step < 300 && s.phase !== 'over'; step++) {
      const waiting = game.waitingOn!(s);
      for (const p of s.players) {
        const legal = game.legalActions!(s, p.id);
        expect(legal.length > 0).toBe(waiting.includes(p.id));
        for (const action of legal) {
          expect(actionSchema.safeParse(action).success).toBe(true);
          expect(game.reduce(s, { playerId: p.id, action }, createRng(step)).ok).toBe(true);
        }
      }
      if (waiting.length === 0) s = timeout(s, step);
      else {
        const legal = game.legalActions!(s, waiting[0]!);
        s = act(s, waiting[0]!, legal[step % legal.length]!, step);
      }
    }
  });

  it('only lets the room move a display on', () => {
    const s = jumpTo(newGame());
    expect(game.waitingOn!(s)).toEqual([]);
    expect(act(s, ROOM_ACTOR, { type: 'tick', now: 1 }).phase).toBe('resolve');
  });
});

describe('theme', () => {
  it('names every engine id', () => {
    const tables: [readonly string[], object][] = [
      [ERAS, theme.eras],
      [SPACE_TYPES, theme.spaces],
      [ITEM_IDS, theme.items],
      [GUS_CARDS, theme.gusCards],
      [PARADOX_EVENTS, theme.paradoxEvents],
      [AWARD_IDS, theme.awards],
      [MODES, theme.modes],
      [TONES, theme.tones],
      [PHASES, theme.phases],
      [PHASES, theme.gus],
    ];
    for (const [ids, table] of tables) expect(Object.keys(table)).toEqual([...ids]);
    expect(theme.crewNames.length).toBeGreaterThanOrEqual(7);
    expect(game.displayName).toBe('Time Repair Crew');
    expect(game.id).toBe('timecrew');
    expect(game.getHostView(newGame()).herald).toBe(theme.gus.roll);
  });
});

describe('prompts', () => {
  const ids = (tone: 'family' | 'cheeky' | 'spicy') =>
    promptPool(placeholderPrompts, { game: 'placeholder', era: 'egypt', tone }).map((p) => p.tier);

  it('stack by tone', () => {
    expect(new Set(ids('family'))).toEqual(new Set(['family']));
    expect(new Set(ids('cheeky'))).toEqual(new Set(['family', 'cheeky']));
    expect(new Set(ids('spicy'))).toEqual(new Set(['family', 'cheeky', 'spicy']));
  });

  it('have unique ids and an era or any', () => {
    expect(new Set(placeholderPrompts.map((p) => p.id)).size).toBe(placeholderPrompts.length);
    for (const p of placeholderPrompts) expect([...ERAS, 'any']).toContain(p.era);
  });

  it("come from the anomaly's era", () => {
    const s = atMission(3);
    const prompt = placeholderPrompts.find((p) => p.id === s.mission!.promptId)!;
    expect([game.getHostView(s).anomaly.era, 'any']).toContain(prompt.era);
  });

  it('do not repeat until the pool runs dry', () => {
    const query = { game: 'placeholder', era: 'egypt', tone: 'family' } as const;
    const rng = createRng(4);
    let used: string[] = ['other'];
    const size = promptPool(placeholderPrompts, query).length;
    const seen: string[] = [];
    for (let i = 0; i < size; i++) {
      const next = selectPrompt(placeholderPrompts, { ...query, used }, rng);
      used = next.used;
      seen.push(next.prompt.id);
    }
    expect(new Set(seen).size).toBe(size);
    const again = selectPrompt(placeholderPrompts, { ...query, used }, rng);
    expect(seen).toContain(again.prompt.id);
    expect(again.used).toEqual(['other', again.prompt.id]);
  });

  it('carry over from the last game through options', () => {
    const s = atMission(3, { usedPromptIds: ['ph-egypt-1'] });
    expect(s.usedPromptIds).toContain('ph-egypt-1');
    expect(s.mission!.promptId).not.toBe('ph-egypt-1');
  });
});
