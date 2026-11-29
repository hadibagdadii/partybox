import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClockRunner } from './clock-runner.js';
import type { ClockTimer, RoomService } from './room-service.js';

beforeEach(() => vi.useFakeTimers({ now: 0 }));
afterEach(() => vi.useRealTimers());

function setup() {
  let timer: ClockTimer | null = { seq: 1, deadline: 1000 };
  const ticks: number[] = [];
  const changed: string[] = [];
  const rooms = {
    clockTimer: () => timer,
    tick: (_: string, now: number) => {
      ticks.push(now);
      timer = null;
      return true;
    },
  } as unknown as RoomService;
  const clock = new ClockRunner({ rooms, onChange: (code) => changed.push(code) });
  return { clock, ticks, changed, set: (next: ClockTimer | null) => (timer = next) };
}

describe('ClockRunner', () => {
  it('ticks once at the deadline, however often it is synced', () => {
    const { clock, ticks, changed } = setup();
    clock.sync('ABCD');
    vi.advanceTimersByTime(600);
    clock.sync('ABCD');
    vi.advanceTimersByTime(399);
    expect(ticks).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(ticks).toEqual([1000]);
    expect(changed).toEqual(['ABCD']);
    vi.advanceTimersByTime(10_000);
    expect(ticks).toHaveLength(1);
  });

  it('rearms for a new timer and drops the old one', () => {
    const { clock, ticks, set } = setup();
    clock.sync('ABCD');
    set({ seq: 2, deadline: 3000 });
    clock.sync('ABCD');
    vi.advanceTimersByTime(2999);
    expect(ticks).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(ticks).toEqual([3000]);
  });

  it('stops when the game has no timer or the room is cancelled', () => {
    const { clock, ticks, set } = setup();
    clock.sync('ABCD');
    set(null);
    clock.sync('ABCD');
    set({ seq: 3, deadline: 500 });
    clock.sync('ABCD');
    clock.cancelAll();
    vi.advanceTimersByTime(10_000);
    expect(ticks).toEqual([]);
  });
});
