import type { TimecrewHostView } from '@partybox/timecrew/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  buildMoment,
  GALLERY_SIZES,
  MOMENT_IDS,
  MOMENT_LABELS,
  type GallerySize,
  type MomentId,
} from '../games/timecrew/board/scenarios';
import { TimecrewBoardScreen } from '../games/timecrew/TimecrewTv';
import { colors } from '../games/timecrew/tokens';

declare global {
  interface Window {
    __timecrewBoard?: {
      setPlayers: (n: GallerySize) => void;
      replay: (id: MomentId) => void;
      setReduced: (on: boolean) => void;
      busy: () => boolean;
    };
    /** Frame times in ms, collected while not null (for scripts/timecrew-fps.mjs). */
    __timecrewFrames?: number[] | null;
  }
}

/** How long the "before" view shows before the moment plays. */
const BEFORE_MS = 700;

/** Rolling frame stats from requestAnimationFrame, updated twice a second. */
function useFps() {
  const [stats, setStats] = useState({ avg: 0, p5: 0 });
  useEffect(() => {
    const frames: number[] = [];
    let last = performance.now();
    let raf = 0;
    let shown = last;
    const loop = (t: number) => {
      const dt = t - last;
      last = t;
      frames.push(dt);
      if (frames.length > 180) frames.shift();
      window.__timecrewFrames?.push(dt);
      if (t - shown > 500 && frames.length > 10) {
        shown = t;
        const sorted = [...frames].sort((a, b) => a - b);
        const mean = frames.reduce((a, b) => a + b, 0) / frames.length;
        setStats({ avg: 1000 / mean, p5: 1000 / sorted[Math.floor(sorted.length * 0.95)]! });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return stats;
}

const sizeOf = (raw: string | null): GallerySize =>
  (GALLERY_SIZES as readonly number[]).includes(Number(raw)) ? (Number(raw) as GallerySize) : 12;

/**
 * Dev-only: the Time Repair Crew board with a replay button for each big moment at 4, 12 and 20
 * players, a reduced-motion toggle, slow motion and an fps meter. `?bare=1` hides the controls
 * (for screenshots); `?slowmo=N` slows the broadcasts and the motion alike.
 */
export function DevTimecrewBoard() {
  const [params] = useSearchParams();
  const bare = params.get('bare') === '1';
  const [players, setPlayers] = useState<GallerySize>(sizeOf(params.get('n')));
  const [reduced, setReduced] = useState(params.get('reduced') === '1');
  const [slowmo, setSlowmo] = useState(() => {
    const n = Number(params.get('slowmo'));
    return Number.isFinite(n) && n >= 1 && n <= 10 ? n : 1;
  });
  const [run, setRun] = useState(0);
  const [moment, setMoment] = useState<MomentId>('hopAll');
  const [view, setView] = useState<TimecrewHostView>(() => buildMoment('hopAll', players).before);
  const timers = useRef<number[]>([]);
  const fps = useFps();

  const clear = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };

  const replay = useCallback(
    (id: MomentId, n: GallerySize = players) => {
      clear();
      const m = buildMoment(id, n);
      setMoment(id);
      setRun((r) => r + 1);
      setView(m.before);
      let at = BEFORE_MS * slowmo;
      for (const b of m.after) {
        at += b.gap * slowmo;
        const t = window.setTimeout(() => {
          timers.current = timers.current.filter((x) => x !== t);
          setView(b.view);
        }, at);
        timers.current.push(t);
      }
    },
    [players, slowmo],
  );

  useEffect(() => {
    window.__timecrewBoard = {
      setPlayers: (n) => {
        setPlayers(n);
        clear();
        setRun((r) => r + 1);
        setView(buildMoment('hopAll', n).before);
      },
      replay: (id) => replay(id),
      setReduced,
      busy: () => timers.current.length > 0,
    };
  }, [replay]);
  useEffect(() => clear, []);

  const motion = useMemo(() => ({ reduced, timeScale: slowmo }), [reduced, slowmo]);
  const pick = (n: GallerySize) => {
    setPlayers(n);
    replay(moment, n);
  };

  return (
    <main
      className="flex h-dvh flex-col"
      style={{ background: colors.consoleDeep, color: colors.paper }}
    >
      {!bare && (
        <header className="flex flex-wrap items-center gap-2 p-2 text-sm">
          <Link to="/dev" className="underline">
            Dev
          </Link>
          <span className="font-bold">Time Repair Crew board</span>
          {GALLERY_SIZES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => pick(n)}
              aria-pressed={players === n}
              className="min-h-10 rounded-lg px-3"
              style={{ background: players === n ? colors.signal : colors.panel }}
            >
              {n} players
            </button>
          ))}
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={reduced}
              onChange={(e) => setReduced(e.target.checked)}
            />
            Reduced motion
          </label>
          <label className="flex items-center gap-1">
            Slow-mo
            <select
              value={slowmo}
              onChange={(e) => setSlowmo(Number(e.target.value))}
              className="rounded bg-slate-800 px-1"
            >
              {[1, 2, 4].map((n) => (
                <option key={n} value={n}>
                  {n}x
                </option>
              ))}
            </select>
          </label>
          <span
            data-testid="fps"
            className="ml-auto rounded-lg px-2 font-mono tabular-nums"
            style={{ background: colors.panel }}
          >
            {fps.avg.toFixed(0)} fps · p5 {fps.p5.toFixed(0)}
          </span>
          <div className="flex w-full flex-wrap gap-1">
            {MOMENT_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => replay(id)}
                className="min-h-10 rounded-lg px-3"
                style={{
                  background: moment === id ? colors.mint : colors.panel,
                  color: moment === id ? colors.ink : colors.paper,
                }}
              >
                {MOMENT_LABELS[id]}
              </button>
            ))}
          </div>
        </header>
      )}
      <div className="relative min-h-0 flex-1">
        <TimecrewBoardScreen key={`${players}-${run}`} view={view} code="TIME" motion={motion} />
      </div>
    </main>
  );
}
