import { describe, expect, it } from 'vitest';
import { cursorAt, eventsSince } from './cursor';
import { engineViews } from './engine-views.testkit';
import { pawnTracks, posesOf } from './keyframes';
import { boardLayout } from './layout';
import { buildMoment, type MomentId } from './scenarios';
import { sceneFromView } from './scene';
import { stepsFor, type BoardStep } from './steps';

/** Every step a TV would build for a game, broadcast by broadcast. */
function gameSteps(n: number, seed: number): BoardStep[][] {
  const views = engineViews(n, seed);
  let tail = sceneFromView(views[0]!);
  let cursor = cursorAt(views[0]!.log);
  return views.slice(1).map((view) => {
    const { events, cursor: next } = eventsSince(cursor, view.log);
    cursor = next;
    const truth = sceneFromView(view);
    const { steps } = stepsFor(tail, events, truth);
    tail = truth;
    return steps;
  });
}

function momentSteps(id: MomentId, n = 12): BoardStep[] {
  const m = buildMoment(id, n);
  let tail = sceneFromView(m.before);
  let cursor = cursorAt(m.before.log);
  return m.after.flatMap(({ view }) => {
    const { events, cursor: next } = eventsSince(cursor, view.log);
    cursor = next;
    const truth = sceneFromView(view);
    const { steps } = stepsFor(tail, events, truth);
    tail = truth;
    return steps;
  });
}

describe('board steps', () => {
  it('hops every pawn that moves in a jump together, in one step', () => {
    let jumps = 0;
    for (const batch of gameSteps(20, 3)) {
      const hops = batch.filter((s) => s.kind === 'hop');
      if (!hops.length) continue;
      jumps += 1;
      // Moves are contiguous in the log, so one broadcast's moves make exactly one hop step.
      expect(hops).toHaveLength(1);
      expect(Object.keys(hops[0]!.hops).length).toBeGreaterThan(1);
    }
    expect(jumps).toBeGreaterThan(0);
  });

  it.each([
    [1920, 1080],
    [1280, 720],
  ])('lands every pawn on its slot in the real fan at %ix%i', (w, h) => {
    const layout = boardLayout(w, h);
    const steps = [
      ...gameSteps(20, 5).flat(),
      ...momentSteps('crowd', 20),
      ...momentSteps('wormhole', 20),
    ];
    for (const step of steps) {
      if (step.duration === 0) continue;
      const truth = posesOf(layout, step.after);
      for (const [id, track] of pawnTracks(layout, step)) {
        const want = truth.get(id)!;
        expect(track.x.at(-1)).toBeCloseTo(want.x, 6);
        expect(track.y.at(-1)).toBeCloseTo(want.y, 6);
        expect(track.times.at(-1)).toBe(1);
        expect(track.times[0]).toBe(0);
        // Times never run backwards.
        for (let i = 1; i < track.times.length; i++)
          expect(track.times[i]!).toBeGreaterThanOrEqual(track.times[i - 1]!);
      }
    }
  });

  it('teleports through wormholes, glitches the anomaly, and flies Fix Tokens', () => {
    const warp = momentSteps('wormhole').find((s) => s.kind === 'warp')!;
    expect(warp.warps.length).toBeGreaterThan(0);
    const glitch = momentSteps('anomaly').find((s) => s.kind === 'glitch')!;
    expect(glitch.glitch).toEqual({ from: 'medieval-5', to: 'future-4' });
    expect(glitch.after.anomaly).toBe('future-4');
    const token = momentSteps('fixToken').find((s) => s.kind === 'token')!;
    expect(token.tokens).toEqual([{ id: 'c0', from: 'medieval-5' }]);
    expect(token.after.tokens.c0).toBe(token.before.tokens.c0! + 1);
    const swap = momentSteps('paradoxSwap', 20).find((s) => s.kind === 'warp')!;
    expect(swap.warps).toHaveLength(20);
  });

  it('floats chronon gains and losses for each pawn', () => {
    const floats = momentSteps('chronons', 20).flatMap((s) => s.floats);
    expect(floats.filter((f) => f.delta > 0)).toHaveLength(10);
    expect(floats.filter((f) => f.delta < 0).length).toBeGreaterThan(0);
  });
});
