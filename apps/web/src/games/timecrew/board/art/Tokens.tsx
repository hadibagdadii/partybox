import { colors } from '../../tokens';

/** The anomaly: a tear in time, drawn in a 100×100 box around its center. */
export function AnomalyMark() {
  return (
    <g>
      <circle cx={50} cy={50} r={46} fill={colors.signal} opacity={0.22} />
      <circle
        cx={50}
        cy={50}
        r={36}
        fill="none"
        stroke={colors.signal}
        strokeWidth={4}
        strokeDasharray="10 7"
      />
      <path
        d="M50 12l7 22 20-12-10 21 22 7-22 7 10 21-20-12-7 22-7-22-20 12 10-21-22-7 22-7-10-21 20 12z"
        fill={colors.signal}
      />
      <path d="M50 30l4 14 13 6-13 6-4 14-4-14-13-6 13-6z" fill={colors.paper} />
    </g>
  );
}

/** A Fix Token: a brass hex coin stamped with a wrench, in a 100×100 box. */
export function FixTokenMark() {
  return (
    <g>
      <path d="M50 4l40 23v46L50 96 10 73V27z" fill={colors.brassDeep} />
      <path d="M50 10l34 20v40L50 90 16 70V30z" fill={colors.brass} />
      <path
        d="M62 30a12 12 0 0 0-15 15L30 62a5 5 0 0 0 7 7l17-17a12 12 0 0 0 15-15l-7 7-7-2-2-7z"
        fill={colors.ink}
      />
    </g>
  );
}
