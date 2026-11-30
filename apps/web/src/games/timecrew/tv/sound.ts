/**
 * Time Repair Crew's TV sounds, synthesized with Web Audio: no audio files. Like Cambio's card
 * sounds they start from the herald's enable tap, are silent until then, and have their own mute.
 * The AudioContext itself is only made inside that tap.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { herald } from '../../../lib/herald';
import { timecrewPrefs } from '../../../lib/storage';
import type { BoardStep } from '../board/steps';
import type { BoardFrame } from '../board/useBoardMotion';

export type TvSound =
  'dice' | 'whoosh' | 'blip' | 'chime' | 'pop' | 'ding' | 'thud' | 'drumroll' | 'sweep';

/** Plays a sound `delay` seconds from now. Behind an interface so tests can listen in. */
export interface Synth {
  play(sound: TvSound, delay: number): void;
  /** Called inside a tap: browsers only start audio from a user gesture. */
  resume(): void;
}

function browserSynth(): Synth | null {
  const Ctx =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0.6;
  master.connect(ctx.destination);

  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
  const data = noise.getChannelData(0);
  // A fixed pattern, not Math.random: the same hiss every time.
  let seed = 31_337;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16_807) % 2_147_483_647;
    data[i] = (seed / 2_147_483_647) * 2 - 1;
  }

  const envelope = (g: GainNode, t: number, peak: number, length: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.012, length / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  };

  const hiss = (
    t: number,
    length: number,
    filter: BiquadFilterType,
    freq: number,
    peak: number,
    sweepTo?: number,
  ) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + length);
    const g = ctx.createGain();
    envelope(g, t, peak, length);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + length + 0.02);
  };

  const tone = (
    t: number,
    length: number,
    type: OscillatorType,
    from: number,
    to: number,
    peak: number,
  ) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    const g = ctx.createGain();
    envelope(g, t, peak, length);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + length + 0.02);
  };

  return {
    resume() {
      void ctx.resume();
    },
    play(sound, delay) {
      if (ctx.state !== 'running') return;
      const t = ctx.currentTime + Math.max(0, delay);
      switch (sound) {
        case 'dice':
          for (let i = 0; i < 4; i++) hiss(t + i * 0.055, 0.03, 'bandpass', 2600 + i * 300, 0.18);
          break;
        case 'whoosh':
          hiss(t, 0.55, 'bandpass', 300, 0.3, 3200);
          tone(t, 0.55, 'sine', 180, 720, 0.08);
          break;
        case 'blip':
          tone(t, 0.09, 'square', 880, 1320, 0.07);
          break;
        case 'chime':
          tone(t, 0.6, 'sine', 1046, 1040, 0.22);
          tone(t + 0.08, 0.7, 'sine', 1568, 1560, 0.16);
          break;
        case 'pop':
          tone(t, 0.08, 'sine', 520, 260, 0.25);
          break;
        case 'ding':
          tone(t, 0.4, 'triangle', 1318, 1310, 0.2);
          break;
        case 'thud':
          tone(t, 0.22, 'sine', 120, 45, 0.6);
          hiss(t, 0.05, 'lowpass', 900, 0.3);
          break;
        case 'drumroll':
          for (let i = 0; i < 22; i++) hiss(t + i * 0.06, 0.05, 'bandpass', 900, 0.08 + i * 0.008);
          tone(t + 1.35, 0.3, 'sine', 140, 60, 0.5);
          break;
        case 'sweep':
          tone(t, 1.4, 'sawtooth', 60, 880, 0.06);
          hiss(t, 1.4, 'highpass', 200, 0.08, 5000);
          break;
      }
    },
  };
}

interface SoundState {
  muted: boolean;
}

let synth: Synth | null | undefined;
let unlocked = false;
let state: SoundState = { muted: timecrewPrefs.soundMuted() };
const listeners = new Set<() => void>();

const getSynth = () => {
  if (synth === undefined) synth = browserSynth();
  return synth;
};

export const tvSounds = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  setMuted(muted: boolean) {
    timecrewPrefs.setSoundMuted(muted);
    state = { muted };
    listeners.forEach((l) => l());
  },
  /** Starts audio; must run inside a tap. The herald's enable tap calls it. */
  unlock() {
    unlocked = true;
    getSynth()?.resume();
  },
  /** Plays if the herald was enabled by a tap and sounds aren't muted. */
  play(sound: TvSound, delayMs = 0) {
    if (!unlocked || !herald.get().enabled || state.muted) return;
    getSynth()?.play(sound, delayMs / 1000);
  },
  /** Tests only: swap the synth and start over as on a fresh page load. */
  reset(replacement?: Synth | null) {
    synth = replacement;
    unlocked = false;
    state = { muted: timecrewPrefs.soundMuted() };
    listeners.forEach((l) => l());
  },
};

herald.onEnable(() => tvSounds.unlock());

export function useTvSoundState(): SoundState {
  return useSyncExternalStore(tvSounds.subscribe, tvSounds.get, tvSounds.get);
}

/** The sound a board step makes as it starts. Hops tick once per step, not per space. */
export function boardCue(step: BoardStep): TvSound | null {
  switch (step.kind) {
    case 'hop':
      return 'dice';
    case 'warp':
      return 'whoosh';
    case 'glitch':
      return 'thud';
    case 'float':
      return 'blip';
    case 'token':
      return 'chime';
    case 'card':
      return 'ding';
    case 'item':
    case 'pop':
      return 'pop';
    case 'quiet':
      return null;
  }
}

/** Plays each board step's sound as it starts on screen. */
export function useBoardSounds(frame: BoardFrame): void {
  const played = useRef<number | null>(null);
  const { playing } = frame;
  useEffect(() => {
    if (!playing || played.current === playing.id) return;
    played.current = playing.id;
    const cue = boardCue(playing.step);
    if (cue) tvSounds.play(cue, playing.step.lead * playing.rate);
  }, [playing]);
}
