import type { TimecrewEvent, TimecrewHostView } from '@partybox/timecrew/client';
import { describe, expect, it } from 'vitest';
import { timing } from '../tokens';
import { cursorAt, eventsSince } from './cursor';
import { engineViews } from './engine-views.testkit';
import { sceneFromView, sceneKey } from './scene';
import { stepsFor } from './steps';
import { BoardFeed } from './useBoardMotion';

/** A feed on a fake clock. */
function harness(first: TimecrewHostView, opts: { reduced?: boolean } = {}) {
  let t = 0;
  const feed = new BoardFeed(first, { now: () => t, ...opts });
  const q = feed.queue;
  return {
    feed,
    q,
    advance(ms: number) {
      t += ms;
      q.tick();
    },
    /** Runs the clock until the queue is idle; returns how many steps played. */
    drain() {
      let played = 0;
      let last = -1;
      for (let guard = 0; guard < 10_000 && !q.idle; guard++) {
        if (q.current && q.current.id !== last) {
          played += 1;
          last = q.current.id;
        }
        t += q.nextWakeIn() ?? 0;
        q.tick();
      }
      return played;
    },
  };
}

describe('log cursor', () => {
  const rs = (round: number): TimecrewEvent => ({ type: 'roundStarted', round });
  const tag = (id: string): TimecrewEvent => ({ type: 'itemGained', contestantId: id });

  it('reads only new events, across the trim when pawns move', () => {
    let c = cursorAt([rs(1), tag('a'), tag('b')]);
    let r = eventsSince(c, [rs(1), tag('a'), tag('b'), tag('c')]);
    expect(r.events).toEqual([tag('c')]);
    c = r.cursor;
    r = eventsSince(c, [rs(1), tag('a'), tag('b'), tag('c'), rs(2), tag('d')]);
    expect(r.events).toEqual([rs(2), tag('d')]);
    c = r.cursor;
    // The engine drops last round's events once pawns move.
    r = eventsSince(c, [rs(2), tag('d'), tag('e')]);
    expect(r.events).toEqual([tag('e')]);
    c = r.cursor;
    // A marker we never saw, after a trim: everything from it is new.
    r = eventsSince(c, [rs(3), tag('f')]);
    expect(r.events).toEqual([rs(3), tag('f')]);
  });

  it('starts over for a new game', () => {
    const c = cursorAt([rs(5), tag('a')]);
    expect(eventsSince(c, [rs(1), tag('b')]).events).toEqual([rs(1), tag('b')]);
  });
});

describe.each([4, 12, 20])('board motion with %i players', (n) => {
  const views = engineViews(n, 30 + n);
  /** A whole game, for bursts long enough to need skipping even at 4 players. */
  const game = engineViews(n, 30 + n, 8);

  it('settles on every real state when broadcasts arrive slowly', () => {
    const h = harness(views[0]!);
    for (const view of views.slice(1)) {
      h.feed.see(view);
      h.drain();
      expect(sceneKey(h.q.scene)).toBe(sceneKey(sceneFromView(view)));
    }
  });

  it('settles on the real state after bursts, skipping to keep up', () => {
    const h = harness(game[0]!);
    // Every broadcast 5 ms apart: far faster than the motion can play.
    for (const view of game.slice(1)) {
      h.feed.see(view);
      h.advance(5);
    }
    h.drain();
    expect(sceneKey(h.q.scene)).toBe(sceneKey(sceneFromView(game.at(-1)!)));
    expect(h.q.collapsed).toBeGreaterThan(0);
    expect(h.q.idle).toBe(true);
  });

  it('keeps the backlog within the lag budget while it plays', () => {
    const h = harness(views[0]!);
    for (const view of views.slice(1)) {
      h.feed.see(view);
      expect(h.q.backlog()).toBeLessThanOrEqual(timing.lagBudget + 1);
      h.advance(25);
    }
  });

  it('plays the steps of a broadcast in event order', () => {
    const h = harness(views[0]!);
    let tail = sceneFromView(views[0]!);
    let cursor = cursorAt(views[0]!.log);
    for (const view of views.slice(1)) {
      const { events, cursor: next } = eventsSince(cursor, view.log);
      cursor = next;
      const truth = sceneFromView(view);
      const expected = stepsFor(tail, events, truth)
        .steps.filter((s) => s.duration > 0)
        .map((s) => s.kind);
      tail = truth;
      h.feed.see(view);
      const played: string[] = [];
      let last = -1;
      for (let guard = 0; guard < 1000 && !h.q.idle; guard++) {
        if (h.q.current && h.q.current.id !== last) {
          played.push(h.q.current.step.kind);
          last = h.q.current.id;
        }
        h.advance(h.q.nextWakeIn() ?? 0);
      }
      expect(played).toEqual(expected);
    }
  });
});
