import { ERAS } from '@partybox/timecrew/client';
import { describe, expect, it } from 'vitest';
import { contrast } from '../../lib/contrast';
import { colors as c, eraPalettes, pawnStyles, PAWN_GLYPHS, spaceColors } from './tokens';

/** Body text: 4.5:1. */
const text: [string, string, string][] = [
  ['paper on console', c.paper, c.console],
  ['paper on deep console', c.paper, c.consoleDeep],
  ['paperDim on deep console', c.paperDim, c.consoleDeep],
  ['ink on paper (herald line)', c.ink, c.paper],
  ['mint on deep console (round)', c.mint, c.consoleDeep],
  ['brass on deep console (chronons)', c.brass, c.consoleDeep],
  ['signal on deep console (anomaly era)', c.signal, c.consoleDeep],
  ['ink on gain float', c.ink, c.gain],
  ['ink on loss float', c.ink, c.loss],
  ['era name on its plate', c.paper, c.consoleDeep],
];

/** Large text and marks: 3:1. */
const large: [string, string, string][] = [
  ...ERAS.flatMap((era) =>
    Object.entries(spaceColors).map(([type, color]): [string, string, string] => [
      `${type} mark on a ${era} tile`,
      color,
      eraPalettes[era].tile,
    ]),
  ),
  ...pawnStyles.map((s, i): [string, string, string] => [`pawn ${i} glyph`, s.mark, s.fill]),
  ['highlight ring on console', c.glow, c.console],
];

/** CIE76 distance between two colors in Lab. */
function deltaE(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const x = (0.4124 * r! + 0.3576 * g! + 0.1805 * bl!) / 0.95047;
    const y = 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
    const z = (0.0193 * r! + 0.1192 * g! + 0.9505 * bl!) / 1.08883;
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
  };
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1! - l2!, a1! - a2!, b1! - b2!);
}

describe('Time Repair Crew contrast', () => {
  it.each(text)('%s is at least 4.5:1', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(large)('%s is at least 3:1', (_, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });
});

describe('pawns', () => {
  it('has 20 pawns with 20 different glyphs', () => {
    expect(pawnStyles).toHaveLength(20);
    expect(new Set(pawnStyles.map((s) => s.glyph)).size).toBe(20);
    expect(new Set(pawnStyles.map((s) => s.glyph))).toEqual(new Set(PAWN_GLYPHS));
  });

  it('keeps every pair of pawn colors apart', () => {
    for (const [i, a] of pawnStyles.entries()) {
      for (const b of pawnStyles.slice(i + 1)) {
        expect(deltaE(a.fill, b.fill), `${a.fill} vs ${b.fill}`).toBeGreaterThan(12);
      }
    }
  });
});
