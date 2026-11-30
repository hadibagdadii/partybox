import { motion } from 'motion/react';
import { memo, useMemo } from 'react';
import type { Playing } from '../../../lib/motion-queue';
import { PawnToken } from '../Pawn';
import { colors, ease, pawnStyle } from '../tokens';
import { pawnTracks, posesOf, type PawnTrack } from './keyframes';
import { PAWN_FILL, type BoardLayout, type PawnPose } from './layout';
import type { BoardScene } from './scene';
import type { BoardStep } from './steps';

/** How long the playing step really lasts on screen, in seconds. */
export const stepSeconds = (p: Playing<BoardStep>) => (p.end - p.start) / 1000;

interface PawnProps {
  index: number;
  base: number;
  pose: PawnPose;
  track: PawnTrack | null;
  /** Keys a fresh animation per step. */
  stepId: number;
  seconds: number;
  highlighted: boolean;
  label: string | null;
}

/**
 * One pawn: the outer element travels (x, y, scale), the inner one hops and spins. Both are
 * transforms; the pawn is always fully visible.
 */
const Pawn = memo(function Pawn({
  index,
  base,
  pose,
  track,
  stepId,
  seconds,
  highlighted,
  label,
}: PawnProps) {
  const style = pawnStyle(index);
  const half = base / 2;
  const scale = pose.size / base;
  const travel = track
    ? {
        animate: {
          x: track.x.map((v) => v - half),
          y: track.y.map((v) => v - half),
          scale: track.scale,
        },
        transition: { duration: seconds, times: track.times, ease: ease.inOutCubic },
      }
    : {
        animate: { x: pose.x - half, y: pose.y - half, scale },
        transition: { duration: 0 },
      };
  const hop = track?.hop;
  const inner = hop
    ? {
        animate: { y: hop.y.map((v) => v / scale), scaleY: hop.scaleY, rotate: 0 },
        transition: { duration: seconds, times: hop.times, ease: ease.outCubic },
      }
    : track?.spin
      ? {
          animate: { y: 0, scaleY: 1, rotate: track.spin },
          transition: { duration: seconds, times: track.times, ease: ease.inOutCubic },
        }
      : { animate: { y: 0, scaleY: 1, rotate: 0 }, transition: { duration: 0 } };
  return (
    <motion.div
      key={track ? stepId : 'rest'}
      data-pawn={index}
      className="pointer-events-none absolute left-0 top-0"
      style={{ width: base, height: base, willChange: 'transform' }}
      initial={false}
      {...travel}
    >
      <motion.div style={{ width: base, height: base, originY: 1 }} initial={false} {...inner}>
        <PawnToken style={style} size={base} />
      </motion.div>
      {highlighted && (
        <div
          data-testid="pawn-highlight"
          className="absolute rounded-full"
          style={{
            inset: -base * 0.14,
            border: `${Math.max(3, base * 0.09)}px solid ${colors.glow}`,
          }}
        />
      )}
      {label && (
        <div
          className="absolute left-1/2 whitespace-nowrap rounded-md px-1.5 font-semibold"
          style={{
            top: base * 1.02,
            transform: `translateX(-50%) scale(${1 / scale})`,
            transformOrigin: 'top center',
            fontSize: Math.max(11, base * 0.3),
            background: colors.consoleDeep,
            color: colors.paper,
          }}
        >
          {label}
        </div>
      )}
    </motion.div>
  );
});

export function PawnLayer({
  layout,
  scene,
  playing,
  highlight,
  names,
}: {
  layout: BoardLayout;
  scene: BoardScene;
  playing: Playing<BoardStep> | null;
  highlight: ReadonlySet<string>;
  names: ReadonlyMap<string, string>;
}) {
  const step = playing?.step ?? null;
  const tracks = useMemo(
    () => (step ? pawnTracks(layout, step) : new Map<string, PawnTrack>()),
    [layout, step],
  );
  const poses = useMemo(() => posesOf(layout, scene), [layout, scene]);
  const base = layout.pawn * PAWN_FILL;
  const seconds = playing ? stepSeconds(playing) : 0;
  const showNames = scene.order.length <= 8;
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{ zIndex: 2 }}
      data-testid="pawn-layer"
    >
      {scene.order.map((id, index) => {
        const pose = poses.get(id);
        if (!pose) return null;
        return (
          <Pawn
            key={id}
            index={index}
            base={base}
            pose={pose}
            track={tracks.get(id) ?? null}
            stepId={playing?.id ?? 0}
            seconds={seconds}
            highlighted={highlight.has(id)}
            label={showNames && pose.labelled ? (names.get(id) ?? null) : null}
          />
        );
      })}
    </div>
  );
}
