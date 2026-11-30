import { createRng } from '@partybox/shared';
import { BOARD } from '@partybox/timecrew/client';
import { describe, expect, it } from 'vitest';
import { boardLayout, boxesOverlap, pawnPoses, type BoardLayout, type Box } from './layout';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `c${i}`);

const circleBox = (p: { x: number; y: number; size: number }): Box => ({
  x: p.x - p.size / 2,
  y: p.y - p.size / 2,
  w: p.size,
  h: p.size,
});

function expectClear(layout: BoardLayout, spaceOf: Map<string, string>, order: string[]) {
  const poses = [...pawnPoses(layout, spaceOf, order).entries()];
  expect(poses).toHaveLength(order.length);
  const screen: Box = { x: 0, y: 0, w: layout.width, h: layout.height };
  for (const [i, [id, p]] of poses.entries()) {
    const b = circleBox(p);
    expect(b.x >= screen.x && b.y >= screen.y, `${id} on screen`).toBe(true);
    expect(b.x + b.w <= screen.w && b.y + b.h <= screen.h, `${id} on screen`).toBe(true);
    expect(boxesOverlap(b, layout.center), `${id} clear of the center band`).toBe(false);
    for (const [other, q] of poses.slice(i + 1)) {
      // Circles: centers at least one diameter apart.
      const apart = Math.hypot(p.x - q.x, p.y - q.y) >= (p.size + q.size) / 2 - 0.01;
      expect(apart, `${id} and ${other} overlap`).toBe(true);
    }
  }
  return poses.map(([, p]) => p);
}

describe.each([
  [1920, 1080, 24],
  [1280, 720, 16],
])('the board at %ix%i', (W, H, floor) => {
  const layout = boardLayout(W, H);

  it('draws all 48 spaces on screen, apart from each other', () => {
    expect(layout.spaces).toHaveLength(48);
    expect(new Set(layout.spaces.map((s) => s.id))).toEqual(new Set(BOARD.map((s) => s.id)));
    for (const [i, s] of layout.spaces.entries()) {
      const tile: Box = {
        x: s.x - layout.tile / 2,
        y: s.y - layout.tile / 2,
        w: layout.tile,
        h: layout.tile,
      };
      expect(tile.x >= 0 && tile.y >= 0, `${s.id} on screen`).toBe(true);
      expect(tile.x + tile.w <= W && tile.y + tile.h <= H, `${s.id} on screen`).toBe(true);
      expect(boxesOverlap(s.cell, layout.center), `${s.id} clear of the center`).toBe(false);
      for (const o of layout.spaces.slice(i + 1)) {
        expect(boxesOverlap(s.cell, o.cell), `${s.id} and ${o.id} cells`).toBe(false);
      }
    }
  });

  it.each(BOARD.map((s) => s.id))('fans 20 pawns on %s without overlaps', (spaceId) => {
    const order = ids(20);
    const poses = expectClear(layout, new Map(order.map((id) => [id, spaceId])), order);
    for (const p of poses) expect(p.size).toBeGreaterThanOrEqual(floor);
  });

  it('fans 20 pawns split over neighbors, and spread at random', () => {
    const order = ids(20);
    const neighbors = ['egypt-3', 'egypt-4', 'egypt-s1', 'egypt-7'];
    expectClear(layout, new Map(order.map((id, i) => [id, neighbors[i % 4]!])), order);
    const rng = createRng(7);
    for (let run = 0; run < 50; run++) {
      const picks = BOARD.slice(0, 6 + rng.int(10));
      const spread = new Map(order.map((id) => [id, picks[rng.int(picks.length)]!.id]));
      expectClear(layout, spread, order);
    }
  });

  it('puts a lone pawn on its tile at full size', () => {
    const [pose] = pawnPoses(layout, new Map([['c0', 'baghdad-2']]), ['c0']).values();
    const spot = layout.byId.get('baghdad-2')!;
    expect(pose).toMatchObject({ x: spot.x, y: spot.y, labelled: true });
    expect(pose!.size).toBeLessThan(layout.tile);
  });
});
