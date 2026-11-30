import type { Era } from '@partybox/timecrew/client';
import { colors, eraPalettes, type EraPalette } from '../../tokens';
import type { Box } from '../layout';

/**
 * Each era's landmark scene, original, drawn in a 240×120 box with the ground along the bottom.
 * Flat shapes and a few highlights: they read at TV distance and cost nothing to composite.
 */
function Landmark({ era, p }: { era: Era; p: EraPalette }) {
  switch (era) {
    case 'dinosaur':
      return (
        <g>
          {/* Volcano with a lava cap and smoke. */}
          <path d="M120 120L160 52h22l40 68z" fill={p.ground} />
          <path d="M160 52h22l-4 8-5-4-4 6-5-4-4 4z" fill={p.accent} />
          <circle cx={168} cy={38} r={9} fill={p.skyLow} opacity={0.7} />
          <circle cx={180} cy={26} r={12} fill={p.skyLow} opacity={0.55} />
          <circle cx={196} cy={14} r={9} fill={p.skyLow} opacity={0.4} />
          {/* A long-necked dinosaur browsing. */}
          <path
            d="M30 120v-14c-6-2-10-8-8-16 2-8 12-12 24-12h18c6-12 10-28 12-40 1-6 6-9 12-8l10 2c4 1 4 5 0 6l-8 1c-2 12-6 30-12 44 8 4 12 12 12 22v15h-8v-10h-8v10h-8v-10H48v10h-8v-10h-2v10z"
            fill={p.ground}
          />
          <circle cx={94} cy={31} r={1.8} fill={p.ink} />
          {/* Ferns. */}
          <path d="M226 120c-2-18-10-30-22-36 10 8 14 20 15 36z" fill={p.ground} />
          <path d="M4 120c2-16 8-26 18-32-6 8-10 18-11 32z" fill={p.ground} />
        </g>
      );
    case 'egypt':
      return (
        <g>
          <circle cx={190} cy={34} r={18} fill={p.skyLow} />
          <path d="M40 120l52-74 52 74z" fill={p.ground} />
          <path d="M92 46l52 74H112z" fill={p.ink} opacity={0.22} />
          {[62, 78].map((y) => (
            <path
              key={y}
              d={`M${92 - (y - 46) * 0.7} ${y}h${(y - 46) * 1.4}`}
              stroke={p.ink}
              strokeOpacity={0.25}
              strokeWidth={2}
            />
          ))}
          <path d="M140 120l32-44 32 44z" fill={p.ground} />
          <path d="M172 76l32 44h-18z" fill={p.ink} opacity={0.22} />
          {/* A palm. */}
          <path
            d="M18 120c2-16 3-30 1-44"
            stroke={p.ink}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M19 76c-10-2-16 2-18 8 6-4 12-5 18-4 2-7 9-11 18-10-7-4-14-2-18 2-2-6-8-9-14-8 6 2 10 6 14 12z"
            fill={p.accent}
          />
        </g>
      );
    case 'baghdad':
      return (
        <g>
          {[
            [20, 20],
            [60, 10],
            [210, 16],
            [180, 36],
            [36, 44],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill={p.ink} />
          ))}
          {/* The House of Wisdom: a domed hall of arches. */}
          <path d="M60 120V72h120v48z" fill={p.ground} />
          <path d="M84 72a36 30 0 0 1 72 0z" fill={p.ground} />
          <path d="M120 42v-8" stroke={p.accent} strokeWidth={3} strokeLinecap="round" />
          <circle cx={120} cy={31} r={3.5} fill={p.accent} />
          {[72, 96, 120, 144, 168].map((x) => (
            <path key={x} d={`M${x - 8} 120v-24a8 8 0 0 1 16 0v24z`} fill={p.sky} />
          ))}
          <path d="M56 72h128" stroke={p.accent} strokeWidth={3} />
          {/* An astrolabe on its ring. */}
          <g transform="translate(206 72)">
            <circle r={20} fill="none" stroke={p.accent} strokeWidth={3} />
            <circle r={13} fill="none" stroke={p.accent} strokeWidth={1.6} />
            <path d="M-20 0h40M0-20v40M-13-13l26 26" stroke={p.accent} strokeWidth={1.4} />
            <circle cy={-24} r={3} fill="none" stroke={p.accent} strokeWidth={2} />
            <path d="M0 20v28" stroke={p.ink} strokeWidth={3} />
          </g>
        </g>
      );
    case 'medieval':
      return (
        <g>
          <path d="M0 120c30-22 70-26 110-16s90 6 130-12v28z" fill={p.skyLow} opacity={0.6} />
          {/* Castle: keep, two towers, crenellations, a banner. */}
          <path d="M70 120V64h100v56z" fill={p.ground} />
          <path d="M50 120V48h28v72zM162 120V48h28v72z" fill={p.ground} />
          {[50, 60, 70, 162, 172, 182].map((x) => (
            <rect key={x} x={x} y={40} width={8} height={10} fill={p.ground} />
          ))}
          {[74, 90, 106, 122, 138, 154].map((x) => (
            <rect key={x} x={x} y={56} width={10} height={10} fill={p.ground} />
          ))}
          <path d="M106 120V96a14 14 0 0 1 28 0v24z" fill={p.sky} />
          <path d="M120 64V30" stroke={p.ink} strokeWidth={2.5} />
          <path d="M120 30h22l-6 7 6 7h-22z" fill={p.accent} />
          <rect x={60} y={68} width={8} height={14} rx={4} fill={p.sky} />
          <rect x={172} y={68} width={8} height={14} rx={4} fill={p.sky} />
        </g>
      );
    case 'wildwest':
      return (
        <g>
          {/* A mesa, a saloon front, a cactus, a tumbleweed. */}
          <path d="M150 120l10-46h60l12 46z" fill={p.skyLow} opacity={0.55} />
          <path d="M40 120V58h28v-8h44v8h28v62z" fill={p.ground} />
          <path d="M40 58h100" stroke={p.ink} strokeWidth={2} strokeOpacity={0.5} />
          <rect x={56} y={70} width={20} height={16} fill={p.sky} />
          <rect x={104} y={70} width={20} height={16} fill={p.sky} />
          <path d="M78 120V96h11v20zM102 120V96H91v20z" fill={p.accent} />
          <rect x={72} y={52} width={36} height={8} fill={p.ink} opacity={0.4} />
          <path
            d="M196 120V74a6 6 0 0 1 12 0v46zM196 96h-8a5 5 0 0 1-5-5v-8a4 4 0 0 1 8 0v5h5zM208 90h7v-6a4 4 0 0 1 8 0v8a5 5 0 0 1-5 5h-10z"
            fill={p.accent}
          />
          <circle
            cx={168}
            cy={112}
            r={8}
            fill="none"
            stroke={p.ink}
            strokeOpacity={0.55}
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />
        </g>
      );
    case 'future':
      return (
        <g>
          {/* A grid floor, two neon towers with rings, a small robot. */}
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M0 ${96 + i * 8}h240`}
              stroke={p.accent}
              strokeOpacity={0.25 + i * 0.1}
              strokeWidth={1}
            />
          ))}
          {[20, 60, 100, 140, 180, 220].map((x) => (
            <path
              key={x}
              d={`M120 92L${(x - 120) * 3 + 120} 120`}
              stroke={p.accent}
              strokeOpacity={0.25}
              strokeWidth={1}
            />
          ))}
          <path d="M96 120V26l10-12 10 12v94z" fill={p.ground} />
          <path d="M106 14v-8" stroke={p.accent} strokeWidth={2} />
          <ellipse
            cx={106}
            cy={52}
            rx={26}
            ry={6}
            fill="none"
            stroke={p.accent}
            strokeWidth={2.5}
          />
          <ellipse cx={106} cy={80} rx={20} ry={5} fill="none" stroke={p.accent} strokeWidth={2} />
          <path d="M140 120V60h24v60z" fill={p.ground} />
          <path
            d="M144 68h16M144 78h16M144 88h16"
            stroke={p.accent}
            strokeWidth={2}
            strokeOpacity={0.7}
          />
          <g transform="translate(196 84)">
            <rect
              x={-12}
              y={-12}
              width={24}
              height={20}
              rx={5}
              fill={p.ground}
              stroke={p.accent}
              strokeWidth={2}
            />
            <circle cx={-5} cy={-2} r={2.5} fill={p.accent} />
            <circle cx={5} cy={-2} r={2.5} fill={p.accent} />
            <path d="M0-12v-6" stroke={p.accent} strokeWidth={2} />
            <rect
              x={-9}
              y={10}
              width={18}
              height={18}
              rx={4}
              fill={p.ground}
              stroke={p.accent}
              strokeWidth={2}
            />
          </g>
        </g>
      );
  }
}

/**
 * An era's panel: its sky, its landmark in the free area away from the tiles, and its name plate.
 * `inner` is the side facing the center band, where the landmark stands.
 */
export function EraBackdrop({
  era,
  box,
  scene,
  name,
  plate,
  id,
}: {
  era: Era;
  box: Box;
  /** The free area for the landmark. */
  scene: Box;
  name: string;
  /** Where the name plate sits. */
  plate: { x: number; y: number; size: number };
  id: string;
}) {
  const p = eraPalettes[era];
  const r = Math.min(box.w, box.h) * 0.06;
  const plateW = name.length * plate.size * 0.72 + plate.size * 1.4;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-sky`} x1={0} y1={0} x2={0} y2={1}>
          <stop offset={0} stopColor={p.sky} />
          <stop offset={1} stopColor={p.skyLow} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={r} />
        </clipPath>
      </defs>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={r} fill={`url(#${id}-sky)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <svg
          x={scene.x}
          y={scene.y}
          width={scene.w}
          height={scene.h}
          viewBox="0 0 240 120"
          preserveAspectRatio="xMidYMax meet"
        >
          <Landmark era={era} p={p} />
        </svg>
      </g>
      {/* An agency label plate: the name reads the same on every sky. */}
      <rect
        x={plate.x - plateW / 2}
        y={plate.y - plate.size * 0.85}
        width={plateW}
        height={plate.size * 1.7}
        rx={plate.size * 0.5}
        fill={colors.consoleDeep}
      />
      <text
        x={plate.x}
        y={plate.y}
        fill={colors.paper}
        fontFamily="Bungee, Archivo, sans-serif"
        fontSize={plate.size}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {name}
      </text>
    </g>
  );
}
