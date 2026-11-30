import { describe, expect, it } from 'vitest';
import { timing } from '../tokens';
import { cameraFor, isIdentity } from './camera';
import { cursorAt, eventsSince } from './cursor';
import { engineViews } from './engine-views.testkit';
import { boardLayout } from './layout';
import { buildMoment, type MomentId } from './scenarios';
import { sceneFromView } from './scene';
import { stepsFor, type BoardStep } from './steps';
import { BoardFeed } from './useBoardMotion';

const layout = boardLayout(1920, 1080);

function momentSteps(id: MomentId, n = 20): BoardStep[] {
  const m = buildMoment(id, n);
  let tail = sceneFromView(m.before);
  let cursor = cursorAt(m.before.log);
  return m.after.flatMap(({ view }) => {
    const { events, cursor: next } = eventsSince(cursor, view.log);
    cursor = next;
    const truth = sceneFromView(view);
    const steps = stepsFor(tail, events, truth).steps;
    tail = truth;
    return steps;
  });
}

const play = (step: BoardStep, compressing = false) =>
  cameraFor(layout, step, { reduced: false, compressing, length: step.duration });

describe('the TV camera', () => {
  it('never moves during a full jump with 20 pawns', () => {
    const views = engineViews(20, 9, 2);
    let t = 0;
    const feed = new BoardFeed(views[0]!, { now: () => t });
    const q = feed.queue;
    let hopped = 0;
    let batches = 0;
    for (const view of views.slice(1)) {
      feed.see(view);
      for (let guard = 0; guard < 1000 && !q.idle; guard++) {
        const p = q.current;
        // Everything the jump makes: moves and space batches. Repair steps (tokens, items, the
        // anomaly) belong to the repair window, which may play while the next round opens.
        const repair = ['itemUsed', 'tokenBought', 'anomalyMoved'].includes(p?.step.source ?? '');
        if (p && !repair) {
          if (p.step.kind === 'hop' && Object.keys(p.step.hops).length === 20) hopped += 1;
          if (p.step.kind === 'float' || p.step.kind === 'warp' || p.step.kind === 'card')
            batches += 1;
          expect(p.step.focus).toBeNull();
          expect(
            cameraFor(layout, p.step, {
              reduced: false,
              compressing: q.compressing,
              length: p.end - p.start,
            }),
          ).toBeNull();
        }
        t += q.nextWakeIn() ?? 0;
        q.tick();
      }
      // Idle: the camera's target is the full board.
      expect(cameraFor(layout, null, { reduced: false, compressing: false, length: 0 })).toBeNull();
    }
    expect(hopped).toBeGreaterThan(0);
    expect(batches).toBeGreaterThan(0);
  });

  it.each([
    'hopAll',
    'crowd',
    'wormhole',
    'chronons',
    'gusCards',
    'paradoxSwap',
    'payouts',
    'fixTokens',
    'shopping',
    'doubleDown',
  ] as const)('keeps the full board for %s', (id) => {
    for (const step of momentSteps(id)) expect(play(step)).toBeNull();
  });

  it.each(['fixToken', 'anomaly', 'freezeRay', 'pickpocket'] as const)(
    'zooms gently for %s, and comes home',
    (id) => {
      const focused = momentSteps(id).filter((s) => s.focus);
      expect(focused).toHaveLength(1);
      const move = play(focused[0]!)!;
      expect(move).not.toBeNull();
      for (const pose of move.poses) expect(pose.scale).toBeLessThanOrEqual(timing.cameraMaxZoom);
      expect(move.poses[1]!.scale).toBeGreaterThan(1);
      expect(isIdentity(move.poses[0]!)).toBe(true);
      expect(isIdentity(move.poses.at(-1)!)).toBe(true);
      // Eases in and out over at least 600 ms each.
      expect(move.times[1]! * move.duration).toBeGreaterThanOrEqual(600);
      expect((1 - move.times[2]!) * move.duration).toBeGreaterThanOrEqual(600);
      // Never shows past the board's edges.
      const { x, y, scale } = move.poses[1]!;
      expect(x).toBeLessThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(0);
      expect(x + scale * layout.width).toBeGreaterThanOrEqual(layout.width - 1e-6);
      expect(y + scale * layout.height).toBeGreaterThanOrEqual(layout.height - 1e-6);
    },
  );

  it('stays home while the queue catches up on a burst, and under reduced motion', () => {
    const m = buildMoment('burst', 20);
    let t = 0;
    const feed = new BoardFeed(m.before, { now: () => t });
    const q = feed.queue;
    // Everything at once: the queue has to compress.
    for (const b of m.after) feed.see(b.view);
    let focusedWhileCompressing = 0;
    for (let guard = 0; guard < 1000 && !q.idle; guard++) {
      const p = q.current;
      if (p?.step.focus && q.compressing) {
        focusedWhileCompressing += 1;
        expect(
          cameraFor(layout, p.step, { reduced: false, compressing: true, length: p.end - p.start }),
        ).toBeNull();
      }
      t += q.nextWakeIn() ?? 0;
      q.tick();
    }
    expect(focusedWhileCompressing).toBeGreaterThan(0);
    const token = momentSteps('fixToken').find((s) => s.focus)!;
    expect(
      cameraFor(layout, token, { reduced: true, compressing: false, length: token.duration }),
    ).toBeNull();
  });
});
