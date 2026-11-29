import { createRng, type HostViewMessage, type PlayerViewMessage } from '@partybox/shared';
import {
  createTimecrewModule,
  ROOM_ACTOR,
  rotationMissions,
  showdownDuel,
  starterPrompts,
  type ClientAction,
  type TimecrewHostView,
  type TimecrewPlayerView,
  type TimecrewState,
} from '@partybox/timecrew';
import { afterEach, describe, expect, it } from 'vitest';
import { planTurn } from './bots/timecrew-bot.js';
import { MemoryRoomStore } from './rooms/room-store.js';
import {
  ok,
  record,
  startTestServer,
  until,
  type Client,
  type TestServer,
  type TestServerOptions,
} from './test-support.js';

let server: TestServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function start(options: TestServerOptions = {}) {
  server = await startTestServer({
    devTools: true,
    bots: { minDelayMs: 0, maxDelayMs: 0, seed: 11 },
    ...options,
  });
  return server;
}

const tc = (m: HostViewMessage | undefined) => m?.game as TimecrewHostView;
const phoneView = (m: PlayerViewMessage | undefined) =>
  m?.game as TimecrewPlayerView | null | undefined;

/** The human plays like a bot does, from their own phone's view. */
function autoplay(phone: Client, seed = 3) {
  const rng = createRng(seed);
  phone.on('player:view', (m) => {
    const view = phoneView(m);
    if (!view || view.legalActions.length === 0) return;
    // A callback rather than emitWithAck: a move still in flight when the test ends is fine.
    phone.emit('game:action', { action: planTurn(view, view.legalActions, rng) }, () => {});
  });
}

const keys = (value: object) => Object.keys(value).sort();

/** Fails on anything in a TV view that should still be secret at its stage. */
function checkHostView(view: TimecrewHostView) {
  const text = JSON.stringify(view);
  for (const privateKey of ['"you":', '"missionPrivate":', '"legalActions":', '"forkOptions":']) {
    expect(text).not.toContain(privateKey);
  }
  for (const c of view.contestants) expect(c).not.toHaveProperty('items');
  for (const choice of view.choices) {
    expect(keys(choice)).toEqual(['contestantId', 'done', 'kind']);
  }
  if (view.phase === 'roll' || view.phase === 'boost') {
    for (const mover of view.movers) expect(mover.roll).toBeNull();
  }
  for (const duel of view.duelWriting ?? []) {
    expect(keys(duel)).toEqual(['challengerId', 'index', 'promptText', 'targetId', 'written']);
  }

  const mission = (view.mission?.view ?? view.duel?.view) as Record<string, unknown> | undefined;
  if (!mission) return;
  const stage = mission.stage as string;
  // Exact keys per stage, so no authorship, vote or solution can slip in before its reveal.
  switch (true) {
    case stage === 'write':
      expect(keys(mission)).toEqual(['promptText', 'stage', 'submitted']);
      return;
    case stage === 'crewPick':
      expect(keys(mission)).toEqual(['picked', 'promptText', 'stage']);
      return;
    case stage === 'ballot' || stage === 'stars':
      expect(keys(mission)).toEqual(['done', 'groups', 'promptText', 'stage']);
      for (const group of mission.groups as { answers: object[] }[]) {
        expect(keys(group)).toEqual(['answers', 'id', 'kind']);
        for (const answer of group.answers) expect(keys(answer)).toEqual(['id', 'text']);
      }
      return;
    case stage === 'pick':
      expect(keys(mission)).toEqual(['done', 'options', 'promptText', 'stage']);
      for (const option of mission.options as object[]) {
        expect(keys(option)).toEqual(['id', 'text']);
      }
      return;
    case stage === 'answer' || /^q\d$/.test(stage): {
      expect(keys(mission)).toEqual(['answered', 'promptText', 'puzzle', 'stage', 'step', 'steps']);
      const puzzle = mission.puzzle as Record<string, unknown>;
      for (const key of Object.keys(puzzle)) {
        expect(['unit', 'tiles', 'statements', 'options', 'things']).toContain(key);
      }
      for (const tile of (puzzle.tiles ?? []) as object[]) {
        expect(keys(tile)).toEqual(['id', 'label']);
      }
      if (puzzle.statements) expect(puzzle.statements).toHaveLength(1);
      return;
    }
    default:
      expect(['reveal', 'done']).toContain(stage);
  }
}

/** Fake History's truth must not be on the TV while players are still writing lies. */
function checkTruthHidden(views: TimecrewHostView[]) {
  let earlier: string[] = [];
  for (const view of views) {
    if (view.mission?.id !== 'fakeHistory') {
      earlier = [];
      continue;
    }
    const { stage, truth } = view.mission.view as { stage: string; truth?: string };
    if (stage === 'write' || stage === 'crewPick') earlier.push(JSON.stringify(view.mission));
    if (truth) for (const seen of earlier) expect(seen).not.toContain(truth);
  }
}

async function botGame(bots: number, mode: 'solo' | 'crews') {
  const s = await start({ test: { clockScale: 0.01, seed: 5 } });
  const tv = await s.client();
  const tvLog = record(tv);
  const { code } = await ok(tv.emitWithAck('room:create', { gameId: 'timecrew' }));
  await ok(tv.emitWithAck('room:setOptions', { options: { rounds: 8, mode } }));
  const human = await s.client();
  await ok(human.emitWithAck('room:join', { code, name: 'Amina' }));
  for (let i = 0; i < bots; i++) await ok(tv.emitWithAck('dev:addBot', {}));
  autoplay(human);
  await ok(human.emitWithAck('game:start', {}));
  await until(() => tvLog.host.at(-1)?.room.phase === 'over', 90_000);
  return { views: tvLog.host.filter((m) => m.game).map(tc), last: tvLog.host.at(-1)! };
}

describe('Time Repair Crew over real sockets', () => {
  for (const bots of [5, 19]) {
    for (const mode of ['solo', 'crews'] as const) {
      it(`plays ${bots} bots and one human to the end in ${mode} mode without leaking`, async () => {
        const { views, last } = await botGame(bots, mode);
        expect(last.room.players).toHaveLength(bots + 1);
        const final = views.at(-1)!;
        expect(final.phase).toBe('over');
        expect(final.mode).toBe(mode);
        expect(final.round).toBe(8);
        expect(final.winners!.length).toBeGreaterThan(0);
        views.forEach(checkHostView);
        checkTruthHidden(views);
        const played = new Set(views.flatMap((v) => (v.mission ? [v.mission.id] : [])));
        const families = views.flatMap((v) => (v.mission ? [v.mission] : []));
        expect(new Set(families.map((m) => m.family))).toEqual(new Set(['creative', 'brain']));
        expect(played.size).toBeGreaterThanOrEqual(6);
      }, 120_000);
    }
  }
});

describe('Time Repair Crew lobby', () => {
  async function lobby(humans: number) {
    const s = await start();
    const tv = await s.client();
    const tvLog = record(tv);
    const { code } = await ok(tv.emitWithAck('room:create', { gameId: 'timecrew' }));
    const phones: Client[] = [];
    for (let i = 0; i < humans; i++) {
      const phone = await s.client();
      await ok(phone.emitWithAck('room:join', { code, name: `P${i}` }));
      phones.push(phone);
    }
    const options = () => tvLog.host.at(-1)!.room.options as Record<string, unknown>;
    return { s, tv, tvLog, code, phones, options };
  }

  it('will not turn spicy on, or start it, without the 18+ confirmation', async () => {
    const store = new MemoryRoomStore();
    const s = await start({ store });
    const tv = await s.client();
    const tvLog = record(tv);
    const { code } = await ok(tv.emitWithAck('room:create', { gameId: 'timecrew' }));
    for (let i = 0; i < 3; i++) await ok(tv.emitWithAck('dev:addBot', {}));
    const refused = { ok: false, error: { code: 'invalid_options' } };
    expect(await tv.emitWithAck('room:setOptions', { options: { tone: 'spicy' } })).toMatchObject(
      refused,
    );

    // Even options that skipped validation cannot start a spicy game.
    const room = store.get(code)!;
    room.options.set('timecrew', { rounds: 8, mode: 'solo', tone: 'spicy' });
    expect(await tv.emitWithAck('dev:start', {})).toMatchObject(refused);
    expect(room.phase).toBe('lobby');
    room.options.delete('timecrew');

    await ok(
      tv.emitWithAck('room:setOptions', {
        options: { tone: 'spicy', adultsConfirmed: true },
      }),
    );
    await ok(tv.emitWithAck('dev:start', {}));
    await until(() => !!tvLog.host.at(-1)?.game);
    expect(tc(tvLog.host.at(-1)).adultsOnly).toBe(true);
  });

  it('deals crews in the lobby, keeps them matching the seats, and reshuffles', async () => {
    const { tv, tvLog, phones, options } = await lobby(6);
    await ok(tv.emitWithAck('room:setOptions', { options: { mode: 'crews' } }));
    await until(() => !!options().crews);
    const crews = () => options().crews as string[][];
    const ids = () => tvLog.host.at(-1)!.room.players.map((p) => p.id);
    expect(crews().flat().sort()).toEqual(ids().sort());

    const deals = new Set([JSON.stringify(crews())]);
    for (let i = 0; i < 5; i++) {
      const before = tvLog.host.length;
      await ok(tv.emitWithAck('room:reshuffle', {}));
      await until(() => tvLog.host.length > before);
      expect(crews().flat().sort()).toEqual(ids().sort());
      deals.add(JSON.stringify(crews()));
    }
    expect(deals.size).toBeGreaterThan(1);
    // Only the TV may reshuffle.
    expect(await phones[0]!.emitWithAck('room:reshuffle', {})).toMatchObject({
      ok: false,
      error: { code: 'not_in_room' },
    });

    await ok(phones[5]!.emitWithAck('room:leave', {}));
    await until(() => tvLog.host.at(-1)!.room.players.length === 5);
    expect(options().crews).toBeUndefined();
  });

  it('seats 20 players and refuses the 21st', async () => {
    const { tv, s, code } = await lobby(1);
    for (let i = 0; i < 19; i++) await ok(tv.emitWithAck('dev:addBot', {}));
    const late = await s.client();
    expect(await late.emitWithAck('room:join', { code, name: 'Zed' })).toMatchObject({
      ok: false,
      error: { code: 'room_full' },
    });
  });

  it('keeps the deadline through refreshes, and moves on while the TV is away', async () => {
    const s = await start({ test: { clockScale: 0.1 } });
    const tv = await s.client();
    const tvLog = record(tv);
    const { code, hostToken } = await ok(tv.emitWithAck('room:create', { gameId: 'timecrew' }));
    const phones: Client[] = [];
    let token = '';
    for (const name of ['Amina', 'Bilal', 'Chen']) {
      const phone = await s.client();
      const joined = await ok(phone.emitWithAck('room:join', { code, name }));
      token ||= joined.playerToken;
      phones.push(phone);
    }
    await ok(phones[0]!.emitWithAck('game:start', {}));
    await until(() => !!tvLog.host.at(-1)?.game);
    const before = tc(tvLog.host.at(-1));
    expect(before.phase).toBe('roll');
    expect(before.timer.deadline).toBeGreaterThan(Date.now());

    tv.disconnect();
    phones[0]!.disconnect();
    const phone = await s.client();
    const phoneLog = record(phone);
    await ok(phone.emitWithAck('player:resume', { code, playerToken: token }));
    await until(() => phoneLog.player.length > 0);
    expect(phoneView(phoneLog.player.at(-1))!.timer.deadline).toBe(before.timer.deadline);

    // Nobody rolls: the room's clock rolls for them, with no TV connected.
    await until(() => phoneView(phoneLog.player.at(-1))!.timer.seq > before.timer.seq, 5000);

    const tv2 = await s.client();
    const log2 = record(tv2);
    await ok(tv2.emitWithAck('host:resume', { code, hostToken }));
    await until(() => !!log2.host.at(-1)?.game);
    expect(tc(log2.host.at(-1)).timer.seq).toBeGreaterThan(before.timer.seq);

    // Phones cannot send the room's own actions.
    expect(
      await phone.emitWithAck('game:action', { action: { type: 'tick', now: 9e15 } }),
    ).toMatchObject({ ok: false, error: { code: 'invalid_action' } });
  }, 20_000);

  it('does not repeat prompts after Play again', async () => {
    const store = new MemoryRoomStore();
    const s = await start({ store, test: { clockScale: 0.01 } });
    const tv = await s.client();
    const tvLog = record(tv);
    const { code } = await ok(tv.emitWithAck('room:create', { gameId: 'timecrew' }));
    await ok(tv.emitWithAck('room:setOptions', { options: { rounds: 8 } }));
    const human = await s.client();
    await ok(human.emitWithAck('room:join', { code, name: 'Amina' }));
    for (let i = 0; i < 2; i++) await ok(tv.emitWithAck('dev:addBot', {}));
    autoplay(human);
    await ok(human.emitWithAck('game:start', {}));
    await until(() => tvLog.host.at(-1)?.room.phase === 'over', 60_000);
    const state = () => store.get(code)!.game!.state as TimecrewState;
    const first = [...state().usedPromptIds];
    expect(first.length).toBeGreaterThanOrEqual(8);

    await ok(human.emitWithAck('game:playAgain', {}));
    expect(state().usedPromptIds.slice(0, first.length)).toEqual(first);
    // The lobby options the TV sees stay free of prompt ids.
    expect(tvLog.host.at(-1)!.room.options).toMatchObject({ usedPromptIds: [] });
  }, 90_000);
});

/**
 * A room of phones dropped straight into one mini game: a game built with only that mission, timed
 * out up to it, then handed to the server, whose own module runs it from there.
 */
async function atMission(missionId: string, humans: number) {
  const store = new MemoryRoomStore();
  const s = await start({ store });
  const tv = await s.client();
  const tvLog = record(tv);
  const { code, hostToken } = await ok(tv.emitWithAck('room:create', { gameId: 'timecrew' }));
  const phones: Client[] = [];
  const logs: ReturnType<typeof record>[] = [];
  const tokens: string[] = [];
  const ids: string[] = [];
  for (let i = 0; i < humans; i++) {
    const phone = await s.client();
    logs.push(record(phone));
    const joined = await ok(phone.emitWithAck('room:join', { code, name: `P${i}` }));
    tokens.push(joined.playerToken);
    ids.push(joined.playerId);
    phones.push(phone);
  }

  const module = createTimecrewModule({
    missions: rotationMissions.filter((m) => m.id === missionId),
    duel: showdownDuel,
    prompts: starterPrompts,
  });
  const rng = createRng(2);
  const room = store.get(code)!;
  let state = module.createInitialState(
    room.seats.map((seat) => ({ id: seat.id, name: seat.name })),
    rng,
  );
  let now = Date.now();
  const tick = () => {
    const result = module.reduce(
      state,
      { playerId: ROOM_ACTOR, action: { type: 'tick', now } },
      rng,
    );
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  };
  for (let i = 0; state.phase !== 'mission'; i++) {
    if (i > 50) throw new Error('never reached the mission');
    tick();
    now += 1_000_000;
  }
  now = Date.now();
  tick();
  state.duels = [];
  room.game = { state, rng };
  room.phase = 'playing';
  await ok(tv.emitWithAck('host:resume', { code, hostToken }));

  const mission = () => tc(tvLog.host.at(-1)).mission!.view as Record<string, unknown>;
  const act = async (i: number, action: ClientAction) =>
    phones[i]!.emitWithAck('game:action', { action });
  await until(() => !!tvLog.host.at(-1)?.game);
  const write = (i: number, text: string) =>
    ok(act(i, { type: 'submit', answer: { kind: 'text', text } }));
  /** The latest view of phone `i`, fetched again so it is never stale. */
  const refresh = async (i: number) => {
    const before = logs[i]!.player.length;
    await ok(phones[i]!.emitWithAck('player:resume', { code, playerToken: tokens[i]! }));
    await until(() => logs[i]!.player.length > before);
    return phoneView(logs[i]!.player.at(-1))!;
  };
  return { tv, tvLog, phones, ids, mission, act, write, refresh };
}

type Groups = { id: string; answers: { id: string; text: string }[] }[];

describe('Time Repair Crew answers', () => {
  it('lets only the TV hide an answer, which stops being votable and stays anonymous', async () => {
    const { tv, tvLog, phones, mission, act, write, refresh } = await atMission('explainItTo', 5);
    for (let i = 0; i < 5; i++) await write(i, `answer number ${i}`);
    await until(() => mission().stage === 'ballot');

    // Five answers make a pair and a three-way; hide one of the three.
    const three = (mission().groups as Groups).find((g) => g.answers.length === 3)!;
    const target = three.answers[0]!;

    // Somebody votes for it before it goes.
    const views = [];
    for (let i = 0; i < 5; i++) views.push(await refresh(i));
    const choicesOf = (v: TimecrewPlayerView) =>
      (v.missionPrivate!.choices as { answerIds: string[] }[]).flatMap((c) => c.answerIds);
    const voter = views.findIndex((v) => choicesOf(v).includes(target.id));
    await ok(act(voter, { type: 'vote', answerIds: [target.id], final: true }));

    expect(await phones[voter]!.emitWithAck('game:hide', { answerId: target.id })).toMatchObject({
      ok: false,
      error: { code: 'not_in_room' },
    });
    expect(await tv.emitWithAck('game:hide', { answerId: 'nope' })).toMatchObject({
      ok: false,
      error: { code: 'invalid_action' },
    });
    expect(await tv.emitWithAck('game:hide', {} as { answerId: string })).toMatchObject({
      ok: false,
      error: { code: 'invalid_payload' },
    });

    const mark = tvLog.host.length;
    await ok(tv.emitWithAck('game:hide', { answerId: target.id }));
    await until(() => tvLog.host.length > mark);
    const after = () => tvLog.host.slice(mark).map(tc);
    expect(JSON.stringify(mission())).not.toContain(target.text);
    // The ballot reopens for everyone, so nobody can tell who had voted for it.
    expect(mission().done).toEqual([]);

    const again = await refresh(voter);
    expect(choicesOf(again)).not.toContain(target.id);
    expect(again.missionPrivate!.votes).not.toContain(target.id);
    expect(await act(voter, { type: 'vote', answerIds: [target.id], final: true })).toMatchObject({
      ok: false,
    });
    after().forEach(checkHostView);

    for (let i = 0; i < 5; i++) {
      const view = await refresh(i);
      if (view.legalActions.some((a) => a.type === 'vote')) {
        await ok(act(i, { type: 'vote', answerIds: [], final: true }));
      }
    }
    await until(() => mission()?.stage === 'reveal');
    for (const view of after()) {
      expect(JSON.stringify(view.mission)).not.toContain(target.text);
      expect(JSON.stringify(view.mission)).not.toContain(target.id);
    }
    // The other answers do get their authors at the reveal.
    expect(JSON.stringify(mission())).toContain('entrantId');
  });

  it('finishes empty ballots only with the last real vote, so they name nobody', async () => {
    const { tv, tvLog, ids, mission, act, write, refresh } = await atMission('explainItTo', 5);
    for (let i = 0; i < 5; i++) await write(i, `answer number ${i}`);
    await until(() => mission().stage === 'ballot');

    // Hiding one of the pair closes it, so the three-way's writers have nothing left to vote on.
    const pair = (mission().groups as Groups).find((g) => g.answers.length === 2)!;
    const mark = tvLog.host.length;
    await ok(tv.emitWithAck('game:hide', { answerId: pair.answers[0]!.id }));
    await until(() => tvLog.host.length > mark);
    expect(mission().groups).toHaveLength(1);

    const views: TimecrewPlayerView[] = [];
    for (let i = 0; i < 5; i++) views.push(await refresh(i));
    const empty = [0, 1, 2, 3, 4].filter((i) =>
      (views[i]!.missionPrivate!.choices as { answerIds: string[] }[]).every(
        (c) => c.answerIds.length === 0,
      ),
    );
    const real = [0, 1, 2, 3, 4].filter((i) => !empty.includes(i));
    expect(empty).toHaveLength(3);
    expect(real).toHaveLength(2);

    for (const [n, i] of real.entries()) {
      // Until the last real vote, the empty-handed are still waited on like anyone else.
      const latest = tc(tvLog.host.at(-1));
      for (const e of empty) expect(latest.waitingOn).toContain(ids[e]);
      const choice = (await refresh(i)).legalActions.find((a) => a.type === 'vote')!;
      await ok(act(i, choice));
      if (n < real.length - 1) {
        await until(() => (mission().done as string[]).includes(ids[i]!));
      }
    }
    await until(() => mission().stage === 'reveal');
    for (const m of tvLog.host.filter((h) => h.game)) {
      const done = (tc(m).mission?.view.done ?? []) as string[];
      for (const e of empty) expect(done).not.toContain(ids[e]);
    }
  });
});
