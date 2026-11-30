import { motion } from 'motion/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ease, timing } from '../tokens';
import { BoardArt } from './BoardArt';
import { cameraFor, IDENTITY } from './camera';
import { AnomalyLayer, Effects } from './Effects';
import { boardLayout, type BoardLayout } from './layout';
import { PawnLayer } from './PawnLayer';
import type { BoardFrame } from './useBoardMotion';

/** Measures the element on mount and on resize only; animation frames never read layout. */
export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, size };
}

/** The reduced-motion highlight: what the last update touched, shown for a moment, never animated. */
function useHighlight(frame: BoardFrame): ReadonlySet<string> {
  const [shown, setShown] = useState<{ key: number; ids: Set<string> } | null>(null);
  const h = frame.highlight;
  useEffect(() => {
    if (!h) return;
    setShown({ key: h.key, ids: new Set(h.ids) });
    const t = setTimeout(() => setShown(null), timing.highlight);
    return () => clearTimeout(t);
  }, [h]);
  return useMemo(() => shown?.ids ?? new Set<string>(), [shown]);
}

/** Pans and zooms the board for single-focus moments; always comes back to the full board. */
function Camera({
  layout,
  frame,
  children,
}: {
  layout: BoardLayout;
  frame: BoardFrame;
  children: ReactNode;
}) {
  const p = frame.playing;
  const move = cameraFor(layout, p?.step ?? null, {
    reduced: frame.reduced,
    compressing: frame.compressing,
    length: p ? p.end - p.start : 0,
  });
  const target = move
    ? {
        animate: {
          x: move.poses.map((c) => c.x),
          y: move.poses.map((c) => c.y),
          scale: move.poses.map((c) => c.scale),
        },
        transition: { duration: move.duration / 1000, times: move.times, ease: ease.inOutSine },
      }
    : {
        animate: { x: IDENTITY.x, y: IDENTITY.y, scale: IDENTITY.scale },
        // Home, slowly, if a burst cut a zoom short; instantly under reduced motion.
        transition: frame.reduced
          ? { duration: 0 }
          : { duration: timing.cameraOut / 1000, ease: ease.inOutSine },
      };
  return (
    <motion.div
      data-testid="camera"
      data-zoomed={move ? 'true' : 'false'}
      className="absolute inset-0"
      style={{ originX: 0, originY: 0, willChange: 'transform' }}
      initial={false}
      {...target}
    >
      {children}
    </motion.div>
  );
}

export function Board({
  frame,
  names,
  center,
}: {
  frame: BoardFrame;
  names: ReadonlyMap<string, string>;
  /** What sits in the center band: GUS, the herald line, the standings. */
  center?: (layout: BoardLayout) => ReactNode;
}) {
  const { ref, size } = useSize();
  const layout = useMemo(
    () => (size && size.w > 0 && size.h > 0 ? boardLayout(size.w, size.h) : null),
    [size],
  );
  const highlight = useHighlight(frame);
  return (
    <div
      ref={ref}
      className="relative h-full w-full overflow-hidden"
      data-testid="timecrew-board"
      data-motion={frame.idle ? 'idle' : 'playing'}
    >
      {layout && (
        <Camera layout={layout} frame={frame}>
          <BoardArt layout={layout} />
          {center && (
            <div
              className="absolute"
              style={{
                left: layout.center.x,
                top: layout.center.y,
                width: layout.center.w,
                height: layout.center.h,
              }}
            >
              {center(layout)}
            </div>
          )}
          <AnomalyLayer
            layout={layout}
            anomaly={frame.scene.anomaly}
            playing={frame.playing}
            reduced={frame.reduced}
            highlighted={highlight.has('anomaly')}
          />
          <PawnLayer
            layout={layout}
            scene={frame.scene}
            playing={frame.playing}
            highlight={highlight}
            names={names}
          />
          <Effects layout={layout} playing={frame.playing} reduced={frame.reduced} />
        </Camera>
      )}
    </div>
  );
}
