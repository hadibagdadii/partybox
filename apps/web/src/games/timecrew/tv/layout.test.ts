import { describe, expect, it } from 'vitest';
import { boardLayout, type Box } from '../board/layout';
import {
  BODY,
  FOOTER,
  HEADER,
  LONGEST_ANSWER,
  MIN_FONT,
  SMALL_TV_SCALE,
  fitsAtMin,
  galleryLayout,
  insideStage,
  matchupLayout,
  overlaps,
  pickListLayout,
  railBox,
  railLayout,
} from './layout';

/** No two boxes overlap and all are on the stage. */
function apart(boxes: Box[]) {
  for (const b of boxes) expect(insideStage(b), JSON.stringify(b)).toBe(true);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(overlaps(boxes[i]!, boxes[j]!), `${i} and ${j}`).toBe(false);
    }
  }
}

/** The smallest text is still at least 18px on a 1280×720 TV. */
const legibleOnSmallTv = () => expect(MIN_FONT * SMALL_TV_SCALE).toBeGreaterThanOrEqual(18);

describe('mission screen rows', () => {
  it('stack header, body and GUS strip without overlap', () => {
    apart([HEADER, BODY, FOOTER]);
  });
});

describe('gallery', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))(
    'fits %i answers of 100 characters apart, at both TV sizes',
    (n) => {
      const slips = galleryLayout(n);
      expect(slips).toHaveLength(n);
      apart(slips.map((s) => s.box));
      for (const s of slips) {
        for (const inner of [s.text, s.meta]) {
          expect(inner.x).toBeGreaterThanOrEqual(s.box.x);
          expect(inner.y + inner.h).toBeLessThanOrEqual(s.box.y + s.box.h);
        }
        expect(overlaps(s.text, s.meta)).toBe(false);
        expect(fitsAtMin(LONGEST_ANSWER, s.text.w, s.text.h)).toBe(true);
      }
      legibleOnSmallTv();
    },
  );
});

describe('head-to-head', () => {
  const cases: [string, number[]][] = [
    ['one duel', [2]],
    ['3 solo', [3]],
    ['8 solo', [2, 2, 2, 2]],
    ['7 crews', [2, 2, 3]],
    ['6 crews', [2, 2, 2]],
    ['6 featured matchups at 20', [2, 2, 2, 2, 2, 2]],
  ];
  it.each(cases)('fits %s with every answer readable', (_, sizes) => {
    const groups = matchupLayout(sizes);
    apart(groups.map((g) => g.box));
    const slips = groups.flatMap((g) => g.slips);
    expect(slips).toHaveLength(sizes.reduce((a, b) => a + b, 0));
    apart(slips.map((s) => s.box));
    for (const s of slips) expect(fitsAtMin(LONGEST_ANSWER, s.text.w, s.text.h)).toBe(true);
    legibleOnSmallTv();
  });
});

describe("Fake History's list", () => {
  it.each(Array.from({ length: 21 }, (_, i) => i + 1))(
    'fits %i options (20 fakes and the truth at most), with room for authors',
    (n) => {
      const rows = pickListLayout(n);
      apart(rows.map((r) => r.box));
      for (const r of rows) {
        expect(overlaps(r.text, r.gutter)).toBe(false);
        expect(fitsAtMin(LONGEST_ANSWER, r.text.w, r.text.h)).toBe(true);
      }
      legibleOnSmallTv();
    },
  );
});

describe('standings rail', () => {
  it.each([1920, 1280])('stays readable for 20 players on the %ipx-wide board', (width) => {
    // The board lays itself out inside the stage, so it is always 1920×1080 there.
    const { center } = boardLayout(1920, 1080);
    const rail = railLayout(20, railBox(center));
    apart(rail.cells);
    for (const c of rail.cells) {
      expect(c.x).toBeGreaterThanOrEqual(center.x);
      expect(c.y + c.h).toBeLessThanOrEqual(center.y + center.h);
    }
    expect(rail.font).toBeGreaterThanOrEqual(MIN_FONT);
    expect(rail.font * (width / 1920)).toBeGreaterThanOrEqual(18);
  });
});
