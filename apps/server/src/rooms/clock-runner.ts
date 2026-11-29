import type { RoomService } from './room-service.js';

export interface ClockRunnerOptions {
  rooms: RoomService;
  /** Called after a timer moves a game on, so views can be pushed. */
  onChange: (code: string) => void;
  /** Test hook: multiplies real waiting time. The engine still sees the full duration. */
  scale?: number | undefined;
  now?: () => number;
}

/**
 * Drives game timers: one timeout per room, at the deadline the game holds. It belongs to the
 * room, not to any socket, so a refreshed TV or phone changes nothing.
 */
export class ClockRunner {
  private readonly rooms: RoomService;
  private readonly onChange: (code: string) => void;
  private readonly scale: number;
  private readonly now: () => number;
  private readonly pending = new Map<string, { key: string; timer: NodeJS.Timeout }>();

  constructor(options: ClockRunnerOptions) {
    this.rooms = options.rooms;
    this.onChange = options.onChange;
    this.scale = options.scale ?? 1;
    this.now = options.now ?? Date.now;
  }

  /** Arms, keeps, or clears the room's timeout to match the game's current timer. */
  sync(code: string): void {
    const running = this.rooms.clockTimer(code);
    if (!running) return this.cancel(code);
    const key = `${running.seq}:${running.deadline}`;
    if (this.pending.get(code)?.key === key) return;
    this.cancel(code);
    const wait = Math.max(0, running.deadline - this.now()) * this.scale;
    const timer = setTimeout(() => this.fire(code, running.deadline), wait);
    timer.unref?.();
    this.pending.set(code, { key, timer });
  }

  cancel(code: string): void {
    clearTimeout(this.pending.get(code)?.timer);
    this.pending.delete(code);
  }

  cancelAll(): void {
    for (const code of [...this.pending.keys()]) this.cancel(code);
  }

  private fire(code: string, deadline: number): void {
    this.pending.delete(code);
    // A timeout can fire a millisecond early; never report a time before the deadline.
    if (this.rooms.tick(code, Math.max(this.now(), deadline))) this.onChange(code);
    else this.sync(code);
  }
}
