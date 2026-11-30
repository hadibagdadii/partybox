import { memo } from 'react';
import { glyphPaths } from './board/art/glyphs';
import type { PawnStyle } from './tokens';

/**
 * A chunky pawn token seen from above at an angle: a darker base, a colored cap with a highlight,
 * and the pawn's glyph, so its color is never the only way to tell it apart.
 */
export const PawnToken = memo(function PawnToken({
  style,
  size,
}: {
  style: PawnStyle;
  size: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <ellipse cx={24} cy={30} rx={21} ry={16} fill="#000" opacity={0.32} />
      <circle cx={24} cy={26} r={21} fill={style.fill} />
      <circle cx={24} cy={26} r={21} fill="#000" opacity={0.28} />
      <circle cx={24} cy={22} r={21} fill={style.fill} />
      <circle
        cx={24}
        cy={22}
        r={19.5}
        fill="none"
        stroke="#000"
        strokeOpacity={0.18}
        strokeWidth={1.5}
      />
      <path
        d="M10 15a16 16 0 0 1 14-8"
        stroke="#fff"
        strokeOpacity={0.5}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
      <svg x={11} y={9} width={26} height={26} viewBox="0 0 24 24">
        <path d={glyphPaths[style.glyph]} fill={style.mark} fillRule="evenodd" />
      </svg>
    </svg>
  );
});
