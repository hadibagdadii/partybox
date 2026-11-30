import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Playing } from '../../../lib/motion-queue';
import { colors, ease, fonts, spaceColors, timing } from '../tokens';
import { SpaceIcon } from './art/SpaceTile';
import { AnomalyMark, FixTokenMark } from './art/Tokens';
import { posesOf } from './keyframes';
import type { BoardLayout, Point } from './layout';
import type { BoardStep, PopKind } from './steps';

/**
 * The playing step's one-off effects. Each mounts fully visible, plays, fades out, and is removed
 * when the step ends: nothing starts at opacity 0, and only transform and opacity animate.
 */

/** Positioned at a point; children are centered on it. */
function At({ p, children, z = 0 }: { p: Point; children: ReactNode; z?: number }) {
  return (
    <div
      className="pointer-events-none absolute left-0 top-0"
      style={{ transform: `translate(${p.x}px, ${p.y}px)`, zIndex: z }}
    >
      <div className="absolute" style={{ transform: 'translate(-50%, -50%)' }}>
        {children}
      </div>
    </div>
  );
}

function Swirl({ size, delay, duration }: { size: number; delay: number; duration: number }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      initial={{ scale: 0.5, rotate: 0, opacity: 1 }}
      animate={{ scale: [0.5, 1.25, 1.4], rotate: [0, 360, 540], opacity: [1, 1, 0] }}
      transition={{ delay, duration, times: [0, 0.6, 1], ease: ease.outCubic }}
      style={{ display: 'block' }}
    >
      <path
        d="M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-6 0 4.5 4.5 0 0 1 9 0 6 6 0 0 1-12 0 7.5 7.5 0 0 1 15 0"
        fill="none"
        stroke={spaceColors.wormhole}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

function FloatText({
  delta,
  size,
  delay,
  duration,
}: {
  delta: number;
  size: number;
  delay: number;
  duration: number;
}) {
  const gain = delta > 0;
  return (
    <motion.div
      className="whitespace-nowrap rounded-full px-2 tabular-nums"
      style={{
        fontFamily: fonts.display.join(','),
        fontSize: size,
        lineHeight: 1.1,
        color: colors.ink,
        background: gain ? colors.gain : colors.loss,
        boxShadow: '0 2px 0 rgba(0,0,0,.35)',
      }}
      initial={{ y: 0, scale: 0.9, opacity: 1 }}
      animate={{ y: [0, -size * 1.6, -size * 2.4], scale: [0.9, 1.1, 1], opacity: [1, 1, 0] }}
      transition={{ delay, duration, times: [0, 0.55, 1], ease: ease.outCubic }}
    >
      {gain ? `+${delta}` : `${delta}`}
    </motion.div>
  );
}

const popIcon: Record<PopKind, ReactNode> = {
  itemGain: <SpaceIcon type="shop" color={spaceColors.shop} />,
  bought: <SpaceIcon type="shop" color={colors.brass} />,
  itemLoss: (
    <g>
      <SpaceIcon type="shop" color={colors.loss} />
      <path d="M4 4l16 16" stroke={colors.loss} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  ),
  frozen: (
    <path
      d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"
      stroke="#bfe9ff"
      strokeWidth={2.2}
      strokeLinecap="round"
      fill="none"
    />
  ),
  doubleDown: null,
};

function Pop({
  kind,
  size,
  delay,
  duration,
}: {
  kind: PopKind;
  size: number;
  delay: number;
  duration: number;
}) {
  return (
    <motion.div
      className="rounded-full"
      style={{
        background: colors.consoleDeep,
        padding: size * 0.12,
        boxShadow: '0 2px 0 rgba(0,0,0,.35)',
      }}
      initial={{ y: 0, scale: 0.7, opacity: 1 }}
      animate={{ y: [0, -size * 0.6, -size * 0.8], scale: [0.7, 1.15, 1], opacity: [1, 1, 0] }}
      transition={{ delay, duration, times: [0, 0.4, 1], ease: ease.outCubic }}
    >
      {kind === 'doubleDown' ? (
        <span
          style={{
            fontFamily: fonts.display.join(','),
            fontSize: size * 0.6,
            color: colors.brass,
            display: 'block',
            lineHeight: 1,
          }}
        >
          ×2
        </span>
      ) : (
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
          {popIcon[kind]}
        </svg>
      )}
    </motion.div>
  );
}

/** A beam from one point to another, drawn by stretching along its length. */
function Beam({
  from,
  to,
  color,
  width,
  delay,
  duration,
}: {
  from: Point;
  to: Point;
  color: string;
  width: number;
  delay: number;
  duration: number;
}) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return (
    <div
      className="pointer-events-none absolute left-0 top-0"
      style={{
        transform: `translate(${from.x}px, ${from.y - width / 2}px) rotate(${angle}deg)`,
        transformOrigin: `0 ${width / 2}px`,
      }}
    >
      <motion.div
        style={{
          width: length,
          height: width,
          borderRadius: width,
          background: color,
          originX: 0,
          boxShadow: `0 0 0 ${width * 0.4}px rgba(191,233,255,.25)`,
        }}
        initial={{ scaleX: 0.02, opacity: 1 }}
        animate={{ scaleX: [0.02, 1, 1], opacity: [1, 1, 0] }}
        transition={{ delay, duration, times: [0, 0.35, 1], ease: ease.outCubic }}
      />
    </div>
  );
}

/** Something that travels from a to b along an arc, then stays put for the rest of the step. */
function Flyer({
  from,
  to,
  lift,
  delay,
  duration,
  children,
}: {
  from: Point;
  to: Point;
  lift: number;
  delay: number;
  duration: number;
  children: ReactNode;
}) {
  const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - lift };
  return (
    <motion.div
      className="pointer-events-none absolute left-0 top-0"
      style={{ zIndex: 5 }}
      initial={{ x: from.x, y: from.y, scale: 0.8, opacity: 1 }}
      animate={{
        x: [from.x, mid.x, to.x],
        y: [from.y, mid.y, to.y],
        scale: [0.8, 1.3, 0.9],
        opacity: [1, 1, 1],
      }}
      transition={{ delay, duration, ease: ease.inOutCubic, times: [0, 0.5, 1] }}
    >
      <div className="absolute" style={{ transform: 'translate(-50%, -50%)' }}>
        {children}
      </div>
    </motion.div>
  );
}

/** The anomaly, at rest or glitching from one space to another. */
export function AnomalyLayer({
  layout,
  anomaly,
  playing,
  reduced,
  highlighted,
}: {
  layout: BoardLayout;
  anomaly: string;
  playing: Playing<BoardStep> | null;
  reduced: boolean;
  highlighted: boolean;
}) {
  const size = layout.tile * 1.15;
  const glitch = !reduced ? playing?.step.glitch : null;
  const spot = layout.byId.get(glitch ? glitch.to : anomaly);
  if (!spot) return null;
  const mark = (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block' }}>
      <AnomalyMark />
    </svg>
  );
  if (!glitch || !playing) {
    return (
      <At p={spot} z={1}>
        <div data-testid="anomaly" data-space={spot.id} style={{ position: 'relative' }}>
          {mark}
          {highlighted && (
            <div
              className="absolute rounded-full"
              style={{
                inset: -size * 0.1,
                border: `${Math.max(3, size * 0.06)}px solid ${colors.glow}`,
              }}
            />
          )}
        </div>
      </At>
    );
  }
  const from = layout.byId.get(glitch.from) ?? spot;
  const k = (playing.end - playing.start) / playing.step.duration;
  const seconds = (playing.end - playing.start) / 1000;
  const lead = (playing.step.lead * k) / 1000 / seconds;
  // Shares of the step: jitter at the old space, blink out, jitter in at the new one, settle.
  const at = (share: number) => lead + (1 - lead) * share;
  const j = layout.pitch * 0.18;
  const times = [0, at(0), at(0.12), at(0.24), at(0.36), at(0.4), at(0.52), at(0.62), at(0.72), 1];
  const xs = [
    from.x,
    from.x,
    from.x + j,
    from.x - j,
    from.x,
    spot.x,
    spot.x - j,
    spot.x + j,
    spot.x,
    spot.x,
  ];
  const ys = [
    from.y,
    from.y,
    from.y - j * 0.5,
    from.y + j * 0.5,
    from.y,
    spot.y,
    spot.y + j * 0.5,
    spot.y,
    spot.y,
    spot.y,
  ];
  const scale = [1, 1, 1.15, 0.9, 0.15, 0.15, 1.25, 0.95, 1.05, 1];
  const ghost = (color: string, dx: number) => (
    <motion.div
      className="absolute inset-0"
      initial={{ x: 0, opacity: 1 }}
      animate={{ x: [0, 0, dx, -dx, 0, 0, -dx, dx, 0, 0], opacity: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0] }}
      transition={{ duration: seconds, times, ease: 'linear' }}
    >
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: 'block' }}>
        <g style={{ opacity: 0.45 }}>
          <circle cx={50} cy={50} r={40} fill={color} />
        </g>
      </svg>
    </motion.div>
  );
  return (
    <motion.div
      key={playing.id}
      data-testid="anomaly"
      data-space={spot.id}
      className="pointer-events-none absolute left-0 top-0"
      style={{ zIndex: 1, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}
      initial={false}
      animate={{ x: xs, y: ys, scale }}
      transition={{ duration: seconds, times, ease: 'linear' }}
    >
      {ghost('#00e5ff', j * 0.8)}
      {ghost('#ff2bd6', -j * 0.8)}
      <div className="absolute inset-0">{mark}</div>
    </motion.div>
  );
}

/** Effects for the playing step, positioned on the board. */
export function Effects({
  layout,
  playing,
  reduced,
}: {
  layout: BoardLayout;
  playing: Playing<BoardStep> | null;
  reduced: boolean;
}) {
  if (!playing || reduced) return null;
  const { step } = playing;
  const k = (playing.end - playing.start) / step.duration;
  const s = (ms: number) => (ms * k) / 1000;
  const lead = s(step.lead);
  const after = posesOf(layout, step.after);
  const before = posesOf(layout, step.before);
  const pawnAt = (scene: 'before' | 'after', id: string) =>
    (scene === 'after' ? after : before).get(id);
  const textSize = Math.max(14, layout.pitch * 0.3);
  const parts: ReactNode[] = [];

  step.floats.forEach((f, i) => {
    const p = pawnAt('after', f.id);
    if (!p) return;
    parts.push(
      <At key={`f${i}`} p={{ x: p.x, y: p.y - p.size * 0.6 }} z={4}>
        <FloatText
          delta={f.delta}
          size={textSize}
          delay={lead + s(timing.floatStagger * i)}
          duration={s(timing.float)}
        />
      </At>,
    );
  });

  for (const w of step.warps) {
    const a = layout.byId.get(w.from);
    const b = layout.byId.get(w.to);
    const size = layout.tile * 1.4;
    if (a)
      parts.push(
        <At key={`wa${w.id}`} p={a} z={2}>
          <Swirl size={size} delay={0} duration={s(timing.warp * 0.5)} />
        </At>,
      );
    if (b)
      parts.push(
        <At key={`wb${w.id}`} p={b} z={2}>
          <Swirl size={size} delay={s(timing.warp * 0.45)} duration={s(timing.warp * 0.55)} />
        </At>,
      );
  }

  step.pops.forEach((pop, i) => {
    const p = pawnAt('after', pop.id);
    if (!p) return;
    parts.push(
      <At key={`p${i}`} p={{ x: p.x, y: p.y - p.size * 0.7 }} z={4}>
        <Pop
          kind={pop.kind}
          size={textSize * 1.3}
          delay={s(timing.floatStagger * i)}
          duration={s(timing.pop)}
        />
      </At>,
    );
  });

  if (step.item) {
    const by = pawnAt('before', step.item.by);
    const target = step.item.target ? pawnAt('before', step.item.target) : undefined;
    const d = s(timing.item);
    if (step.item.item === 'freezeRay' && by && target) {
      parts.push(
        <Beam
          key="beam"
          from={by}
          to={target}
          color="#bfe9ff"
          width={layout.pitch * 0.12}
          delay={lead}
          duration={d}
        />,
      );
      parts.push(
        <At key="ice" p={target} z={4}>
          <Pop kind="frozen" size={textSize * 1.5} delay={lead + d * 0.3} duration={d * 0.7} />
        </At>,
      );
    } else if (step.item.item === 'pickpocket' && by && target) {
      parts.push(
        <Flyer
          key="coin"
          from={target}
          to={by}
          lift={layout.pitch * 1.2}
          delay={lead}
          duration={d * 0.8}
        >
          <svg width={textSize * 1.4} height={textSize * 1.4} viewBox="0 0 24 24">
            <SpaceIcon type="chronon" color={spaceColors.chronon} />
          </svg>
        </Flyer>,
      );
    } else if (step.item.item === 'butterflyNet' && by) {
      parts.push(
        <At key="net" p={{ x: by.x, y: by.y - by.size }} z={4}>
          <motion.svg
            width={textSize * 2.2}
            height={textSize * 2.2}
            viewBox="0 0 24 24"
            style={{ originX: 0.2, originY: 0.9, display: 'block' }}
            initial={{ rotate: -50, opacity: 1 }}
            animate={{ rotate: [-50, 40, 20], opacity: [1, 1, 0] }}
            transition={{ duration: d, times: [0, 0.5, 1], ease: ease.outCubic }}
          >
            <path d="M3 21L12 12" stroke={colors.paper} strokeWidth={2} strokeLinecap="round" />
            <path
              d="M12 12c0-6 3-9 8-9 1 5-2 9-8 9z"
              fill="none"
              stroke={colors.mint}
              strokeWidth={2}
              strokeDasharray="2 1.5"
            />
          </motion.svg>
        </At>,
      );
    } else if (step.item.item === 'doubleDown' && by) {
      parts.push(
        <At key="x2" p={{ x: by.x, y: by.y - by.size * 0.7 }} z={4}>
          <Pop kind="doubleDown" size={textSize * 1.6} delay={0} duration={d} />
        </At>,
      );
    }
  }

  step.tokens.forEach((t, i) => {
    const from = layout.byId.get(t.from);
    const to = pawnAt('after', t.id);
    if (!from || !to) return;
    const size = layout.tile * 0.9;
    parts.push(
      <Flyer
        key={`t${i}`}
        from={from}
        to={{ x: to.x, y: to.y - to.size * 0.2 }}
        lift={layout.pitch * 2}
        delay={lead + s(timing.floatStagger * i)}
        duration={s(timing.tokenFly)}
      >
        <svg width={size} height={size} viewBox="0 0 100 100" data-testid="flying-token">
          <FixTokenMark />
        </svg>
      </Flyer>,
    );
  });

  return (
    <div
      key={playing.id}
      className="pointer-events-none absolute inset-0"
      style={{ zIndex: 3 }}
      data-testid="effects"
    >
      {parts}
    </div>
  );
}
