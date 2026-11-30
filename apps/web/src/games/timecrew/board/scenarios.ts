/**
 * Gallery moments as public host views, built from client-safe data only (the board, the theme and
 * the view types): the engine package root, with its prompt answers, never enters the browser.
 * Each moment is a "before" view and the broadcasts that follow it.
 */
import { createRng } from '@partybox/shared';
import {
  BOARD,
  ERAS,
  spaceAt,
  theme,
  TOKEN_PRICE,
  type Era,
  type Phase,
  type TimecrewEvent,
  type TimecrewHostView,
} from '@partybox/timecrew/client';

export const GALLERY_SIZES = [4, 12, 20] as const;
export type GallerySize = (typeof GALLERY_SIZES)[number];

export const MOMENT_IDS = [
  'hopAll',
  'crowd',
  'wormhole',
  'anomaly',
  'chronons',
  'gusCards',
  'paradoxSwap',
  'freezeRay',
  'pickpocket',
  'butterflyNet',
  'doubleDown',
  'shopping',
  'fixToken',
  'fixTokens',
  'payouts',
  'burst',
] as const;
export type MomentId = (typeof MOMENT_IDS)[number];

export const MOMENT_LABELS: Record<MomentId, string> = {
  hopAll: 'Everyone hops at once',
  crowd: 'All land on one space',
  wormhole: 'Wormholes',
  anomaly: 'Anomaly jumps eras',
  chronons: 'Chronon gains and losses',
  gusCards: 'GUS Says cards',
  paradoxSwap: 'Era Shuffle',
  freezeRay: 'Freeze Ray',
  pickpocket: 'Pickpocket',
  butterflyNet: 'Butterfly Net',
  doubleDown: 'Double Down',
  shopping: 'Gadget Shop',
  fixToken: 'Fix Token (one buyer)',
  fixTokens: 'Fix Tokens (several buyers)',
  payouts: 'Mission payouts',
  burst: 'Burst of everything',
};

export interface Broadcast {
  view: TimecrewHostView;
  /** Ms after the previous broadcast. */
  gap: number;
}

export interface Moment {
  id: MomentId;
  before: TimecrewHostView;
  after: Broadcast[];
}

const NAMES = [
  'Ada',
  'Bilal',
  'Chen',
  'Dara',
  'Eli',
  'Fatima',
  'Gus Jr',
  'Hana',
  'Ivo',
  'Jaya',
  'Kofi',
  'Lena',
  'Malik',
  'Noor',
  'Oskar',
  'Priya',
  'Quinn',
  'Rafa',
  'Sami',
  'Tess',
];

interface Pawn {
  id: string;
  name: string;
  spaceId: string;
  chronons: number;
  tokens: number;
}

interface Table {
  round: number;
  phase: Phase;
  pawns: Pawn[];
  anomaly: string;
  log: TimecrewEvent[];
}

const eraOf = (id: string) => spaceAt(id).era;
const mainSpaces = (era: Era) => BOARD.filter((s) => s.era === era && !s.shortcut);

function viewOf(t: Table): TimecrewHostView {
  return {
    phase: t.phase,
    round: t.round,
    rounds: 12,
    mode: 'solo',
    tone: 'family',
    adultsOnly: false,
    herald: theme.gus[t.phase],
    timer: { seq: 1, durationMs: 15000, deadline: null },
    anomaly: { spaceId: t.anomaly, era: eraOf(t.anomaly) },
    tokenPrice: TOKEN_PRICE,
    players: t.pawns.map((p) => ({ id: `p-${p.id}`, name: p.name, contestantId: p.id })),
    contestants: t.pawns.map((p) => ({
      id: p.id,
      name: p.name,
      memberIds: [`p-${p.id}`],
      rollerId: `p-${p.id}`,
      spaceId: p.spaceId,
      chronons: p.chronons,
      tokens: p.tokens,
      itemCount: 0,
      frozen: false,
      doubleDown: false,
      catchUp: false,
      rank: 1,
    })),
    movers: [],
    choices: [],
    duels: [],
    mission: null,
    duel: null,
    duelWriting: null,
    payouts: null,
    passed: [],
    audit: null,
    winners: null,
    waitingOn: [],
    log: [...t.log],
  };
}

const clone = (t: Table): Table => ({
  ...t,
  pawns: t.pawns.map((p) => ({ ...p })),
  log: [...t.log],
});

/** Walks `steps` spaces, taking the shortcut at a fork when `short`. */
function walk(from: string, steps: number, short: boolean): string[] {
  const path: string[] = [];
  let at = from;
  for (let i = 0; i < steps; i++) {
    const next = spaceAt(at).next;
    at = (short && next[1]) || next[0]!;
    path.push(at);
  }
  return path;
}

function startTable(n: number, seed: number): Table {
  const rng = createRng(seed);
  const spots = BOARD.filter((s) => !s.shortcut);
  return {
    round: 3,
    phase: 'resolve',
    anomaly: 'medieval-5',
    log: [{ type: 'roundStarted', round: 3 }],
    pawns: Array.from({ length: n }, (_, i) => ({
      id: `c${i}`,
      name: NAMES[i]!,
      // Spread over the first two eras, a few sharing spaces.
      spaceId: spots[rng.int(Math.min(spots.length, 16))]!.id,
      chronons: 6 + rng.int(30),
      tokens: rng.int(3),
    })),
  };
}

/** Appends events and applies them to the table, returning the broadcast. */
function broadcast(
  t: Table,
  events: TimecrewEvent[],
  apply: (t: Table) => void,
  gap: number,
  phase?: Phase,
): Broadcast {
  t.log.push(...events);
  apply(t);
  if (phase) t.phase = phase;
  return { view: viewOf(t), gap };
}

const pawn = (t: Table, id: string) => t.pawns.find((p) => p.id === id)!;

function hopAll(t: Table, seed: number, gap = 300): Broadcast {
  const rng = createRng(seed);
  const events: TimecrewEvent[] = t.pawns.map((p) => {
    const roll = 1 + rng.int(6);
    return {
      type: 'moved',
      contestantId: p.id,
      roll,
      path: walk(p.spaceId, roll, rng.int(2) === 0),
    };
  });
  return broadcast(
    t,
    events,
    (x) => {
      for (const e of events)
        if (e.type === 'moved') pawn(x, e.contestantId).spaceId = e.path.at(-1)!;
    },
    gap,
  );
}

function chrononBatch(t: Table, gap = 300): Broadcast[] {
  const gains = t.pawns.filter((_, i) => i % 2 === 0);
  const losses = t.pawns.filter((_, i) => i % 2 === 1);
  return [
    broadcast(
      t,
      [
        {
          type: 'batch',
          space: 'chronon',
          results: gains.map((p) => ({ contestantId: p.id, delta: 3 })),
        },
      ],
      (x) => gains.forEach((p) => (pawn(x, p.id).chronons += 3)),
      gap,
    ),
    broadcast(
      t,
      [
        {
          type: 'batch',
          space: 'glitch',
          results: losses.map((p) => ({ contestantId: p.id, delta: -Math.min(3, p.chronons) })),
        },
      ],
      (x) => losses.forEach((p) => (pawn(x, p.id).chronons = Math.max(0, p.chronons - 3))),
      100,
    ),
  ];
}

function wormholes(t: Table, seed: number, gap = 300): Broadcast {
  const rng = createRng(seed);
  const who = t.pawns.filter((_, i) => i % 3 === 0);
  const results = who.map((p) => {
    const others = ERAS.filter((e) => e !== eraOf(p.spaceId));
    const spots = mainSpaces(others[rng.int(others.length)]!);
    return { contestantId: p.id, to: spots[rng.int(spots.length)]!.id };
  });
  return broadcast(
    t,
    [{ type: 'batch', space: 'wormhole', results }],
    (x) => {
      for (const r of results) pawn(x, r.contestantId).spaceId = r.to;
    },
    gap,
  );
}

function anomalyJump(t: Table, to: string, gap = 300): Broadcast {
  return broadcast(
    t,
    [{ type: 'anomalyMoved', spaceId: to }],
    (x) => (x.anomaly = to),
    gap,
    'repair',
  );
}

function buy(t: Table, ids: string[], gap = 300): Broadcast {
  for (const id of ids) pawn(t, id).chronons = Math.max(pawn(t, id).chronons, TOKEN_PRICE + 4);
  const events: TimecrewEvent[] = ids.map((id) => ({
    type: 'tokenBought',
    contestantId: id,
    price: TOKEN_PRICE,
  }));
  return broadcast(
    t,
    events,
    (x) => {
      for (const id of ids) {
        pawn(x, id).tokens += 1;
        pawn(x, id).chronons -= TOKEN_PRICE;
      }
    },
    gap,
    'repair',
  );
}

export function buildMoment(id: MomentId, n: GallerySize | number): Moment {
  const t = startTable(n, 11 + n);
  const ids = t.pawns.map((p) => p.id);
  const far = ids.at(-1)!;
  const first = ids[0]!;
  // Some moments need their own starting layout; set it before the "before" view.
  if (id === 'crowd') {
    const target = 'baghdad-4';
    // Line everyone up behind the target so they all land on it this jump.
    const line: string[] = [];
    let at = target;
    while (line.length < 12) {
      const back = BOARD.filter((s) => s.next.includes(at));
      at = (back.find((s) => !s.shortcut) ?? back[0]!).id;
      line.push(at);
    }
    t.pawns.forEach((p, i) => (p.spaceId = line[i % line.length]!));
  }
  if (id === 'fixToken' || id === 'fixTokens' || id === 'pickpocket' || id === 'freezeRay') {
    t.pawns.forEach((p, i) => (p.spaceId = mainSpaces(ERAS[i % 6]!)[(i * 3) % 7]!.id));
  }
  if (id === 'fixToken' || id === 'fixTokens') {
    const buyers = id === 'fixToken' ? [first] : ids.filter((_, i) => i % 3 === 0);
    for (const b of buyers) {
      pawn(t, b).spaceId = t.anomaly;
      pawn(t, b).chronons = TOKEN_PRICE + 4;
    }
  }
  const before = viewOf(clone(t));
  const after: Broadcast[] = [];
  switch (id) {
    case 'hopAll':
      after.push(hopAll(t, 5));
      break;
    case 'crowd': {
      const events: TimecrewEvent[] = t.pawns.map((p) => {
        const path: string[] = [];
        let at = p.spaceId;
        while (at !== 'baghdad-4') {
          at = spaceAt(at).next[0]!;
          path.push(at);
        }
        return { type: 'moved', contestantId: p.id, roll: path.length, path };
      });
      after.push(
        broadcast(t, events, (x) => x.pawns.forEach((p) => (p.spaceId = 'baghdad-4')), 300),
      );
      break;
    }
    case 'wormhole':
      after.push(wormholes(t, 3));
      break;
    case 'anomaly':
      after.push(anomalyJump(t, 'future-4'));
      break;
    case 'chronons':
      after.push(...chrononBatch(t));
      break;
    case 'gusCards': {
      const a = pawn(t, first);
      const b = pawn(t, far);
      const turbo = walk(a.spaceId, 3, false).at(-1)!;
      const ping = mainSpaces(eraOf(t.anomaly))[2]!.id;
      after.push(
        broadcast(
          t,
          [
            {
              type: 'batch',
              space: 'gus',
              results: [
                { contestantId: a.id, card: 'turbo', to: turbo },
                { contestantId: b.id, card: 'anomalyPing', to: ping },
                ...(ids[1] && ids[1] !== far
                  ? [{ contestantId: ids[1], card: 'payday' as const, delta: 5 }]
                  : []),
              ],
            },
          ],
          (x) => {
            pawn(x, a.id).spaceId = turbo;
            pawn(x, b.id).spaceId = ping;
            if (ids[1] && ids[1] !== far) pawn(x, ids[1]).chronons += 5;
          },
          300,
        ),
      );
      break;
    }
    case 'paradoxSwap': {
      t.phase = 'paradox';
      const shift = 2;
      after.push(
        broadcast(
          t,
          [{ type: 'paradox', event: 'swapEras' }],
          (x) => {
            for (const p of x.pawns) {
              const from = spaceAt(p.spaceId);
              const era = ERAS[(ERAS.indexOf(from.era) + shift) % ERAS.length]!;
              const index = from.shortcut
                ? 3
                : mainSpaces(from.era).findIndex((s) => s.id === from.id);
              const target = mainSpaces(era);
              p.spaceId = target[Math.min(index, target.length - 1)]!.id;
            }
          },
          300,
        ),
      );
      break;
    }
    case 'freezeRay':
      after.push(
        broadcast(
          t,
          [{ type: 'itemUsed', contestantId: first, item: 'freezeRay', targetId: far }],
          () => {},
          300,
          'repair',
        ),
      );
      break;
    case 'pickpocket': {
      const amount = Math.min(5, pawn(t, far).chronons);
      after.push(
        broadcast(
          t,
          [{ type: 'itemUsed', contestantId: first, item: 'pickpocket', targetId: far, amount }],
          (x) => {
            pawn(x, far).chronons -= amount;
            pawn(x, first).chronons += amount;
          },
          300,
          'repair',
        ),
      );
      break;
    }
    case 'butterflyNet': {
      const to = mainSpaces('egypt')[3]!.id;
      after.push(
        broadcast(
          t,
          [
            { type: 'itemUsed', contestantId: first, item: 'butterflyNet', era: 'egypt' },
            { type: 'anomalyMoved', spaceId: to },
          ],
          (x) => (x.anomaly = to),
          300,
          'repair',
        ),
      );
      break;
    }
    case 'doubleDown':
      after.push(
        broadcast(
          t,
          [{ type: 'itemUsed', contestantId: first, item: 'doubleDown' }],
          () => {},
          300,
          'repair',
        ),
      );
      break;
    case 'shopping':
      after.push(
        broadcast(
          t,
          ids
            .filter((_, i) => i % 2 === 0)
            .map((c): TimecrewEvent => ({ type: 'bought', contestantId: c })),
          () => {},
          300,
          'choices',
        ),
        broadcast(
          t,
          [
            { type: 'itemGained', contestantId: far },
            { type: 'itemLost', contestantId: first },
          ],
          () => {},
          900,
        ),
      );
      break;
    case 'fixToken':
      after.push(buy(t, [first]));
      break;
    case 'fixTokens':
      after.push(
        buy(
          t,
          ids.filter((_, i) => i % 3 === 0),
        ),
      );
      break;
    case 'payouts': {
      const payouts = t.pawns.map((p, i) => ({
        contestantId: p.id,
        rank: i < 3 ? i + 1 : null,
        amount: [10, 7, 5][i] ?? 2,
        doubled: false,
      }));
      after.push(
        broadcast(
          t,
          [{ type: 'missionPaid', missionId: 'explainItTo', payouts }],
          (x) => {
            for (const pay of payouts) pawn(x, pay.contestantId).chronons += pay.amount;
          },
          300,
          'mission',
        ),
      );
      break;
    }
    case 'burst': {
      // Faster than anything can play: the queue speeds up, skips, and still lands on the truth.
      after.push(hopAll(t, 8, 300));
      after.push({ ...chrononBatch(t)[0]!, gap: 120 });
      after.push({ ...wormholes(t, 9, 120) });
      after.push({ ...anomalyJump(t, 'wildwest-2', 120) });
      after.push({ ...buy(t, [first], 120) });
      t.phase = 'roll';
      t.round = 4;
      t.log = [{ type: 'roundStarted', round: 4 }];
      after.push({ view: viewOf(t), gap: 120 });
      after.push(hopAll(t, 10, 120));
      after.push(hopAll(t, 12, 120));
      break;
    }
  }
  return { id, before, after };
}
