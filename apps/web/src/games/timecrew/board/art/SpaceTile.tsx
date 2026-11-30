import type { SpaceType } from '@partybox/timecrew/client';
import { colors, spaceColors } from '../../tokens';

/** Space type icons, original, drawn in a 24×24 box with round strokes. */
export function SpaceIcon({ type, color }: { type: SpaceType; color: string }) {
  const stroke = {
    stroke: color,
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
  } as const;
  switch (type) {
    case 'chronon':
      // A coin with an hourglass.
      return (
        <g>
          <circle cx={12} cy={12} r={9} fill={color} />
          <path d="M8.5 7h7l-3.5 5 3.5 5h-7l3.5-5z" fill={colors.ink} />
        </g>
      );
    case 'glitch':
      // A broken screen: a box split by a jagged crack.
      return (
        <g {...stroke}>
          <path d="M4 5h7l-2 5 3 3-2 6H4z" />
          <path d="M14 5h6v14h-7l2-5-3-3z" />
        </g>
      );
    case 'wormhole':
      return (
        <path
          {...stroke}
          d="M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-6 0 4.5 4.5 0 0 1 9 0 6 6 0 0 1-12 0 7.5 7.5 0 0 1 15 0"
        />
      );
    case 'shop':
      // A gadget bag with a lightning tag.
      return (
        <g>
          <path {...stroke} d="M9 8V6a3 3 0 0 1 6 0v2" />
          <path d="M4.5 8h15l-1.2 12H5.7z" fill={color} />
          <path d="M12.8 10.5l-3 4h2.4l-1 3 3-4h-2.4z" fill={colors.ink} />
        </g>
      );
    case 'paradox':
      // Two arrows trading places.
      return (
        <g {...stroke}>
          <path d="M4 8h13M14 4.5L17.5 8 14 11.5" />
          <path d="M20 16H7M10 12.5L6.5 16l3.5 3.5" />
        </g>
      );
    case 'duel':
      // Crossed blades.
      return (
        <g {...stroke}>
          <path d="M5 5l11 11M19 5L8 16" />
          <path d="M14 18l4-4M6 14l4 4" />
        </g>
      );
    case 'gus':
      // GUS's screen, small.
      return (
        <g>
          <rect x={3.5} y={5} width={17} height={14} rx={3} fill={color} />
          <rect x={7} y={9} width={3} height={3} rx={0.8} fill={colors.ink} />
          <rect x={14} y={9} width={3} height={3} rx={0.8} fill={colors.ink} />
          <path d="M8.5 15.5h7" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" />
          <path d="M12 5V2.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      );
  }
}

export function SpaceTile({
  x,
  y,
  size,
  type,
  fill,
  shortcut,
}: {
  x: number;
  y: number;
  size: number;
  type: SpaceType;
  fill: string;
  shortcut: boolean;
}) {
  const r = size * 0.22;
  const accent = spaceColors[type];
  const icon = size * 0.56;
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2})`}>
      {/* A plinth under the tile gives it a chunky, pressed-button depth. */}
      <rect
        y={size * 0.07}
        width={size}
        height={size}
        rx={r}
        fill={colors.consoleDeep}
        opacity={0.55}
      />
      <rect width={size} height={size} rx={r} fill={fill} />
      <rect
        x={1.5}
        y={1.5}
        width={size - 3}
        height={size - 3}
        rx={r - 1.5}
        fill="none"
        stroke={accent}
        strokeWidth={Math.max(2, size * 0.05)}
        strokeDasharray={shortcut ? `${size * 0.12} ${size * 0.08}` : undefined}
      />
      <svg
        x={(size - icon) / 2}
        y={(size - icon) / 2}
        width={icon}
        height={icon}
        viewBox="0 0 24 24"
      >
        <SpaceIcon type={type} color={accent} />
      </svg>
    </g>
  );
}
