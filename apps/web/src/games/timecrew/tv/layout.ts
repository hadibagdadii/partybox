/**
 * Mission screen geometry: pure functions in stage pixels (the TV is a fixed 1920×1080 stage,
 * scaled to the screen), so tests can prove every layout fits without a DOM.
 *
 * At 1280×720 the stage is drawn at 2/3 scale, so the smallest text here (MIN_FONT) is still
 * 18px on a 720p TV.
 */
import { STAGE_H, STAGE_W } from '../../../components/Stage';
import { ANSWER_MAX } from '@partybox/timecrew/client';
import type { Box } from '../board/layout';

export const MIN_FONT = 27;
export const MAX_FONT = 44;
/** The smallest stage scale we design for: a 1280×720 TV. */
export const SMALL_TV_SCALE = 1280 / STAGE_W;

const SIDE = 32;
const GAP = 12;
/** Rows of the mission screen: header, body, and GUS's strip at the bottom. */
export const HEADER: Box = { x: SIDE, y: 16, w: STAGE_W - SIDE * 2, h: 96 };
export const FOOTER: Box = { x: SIDE, y: STAGE_H - 104, w: STAGE_W - SIDE * 2, h: 96 };
export const BODY: Box = {
  x: SIDE,
  y: HEADER.y + HEADER.h + 8,
  w: STAGE_W - SIDE * 2,
  h: FOOTER.y - (HEADER.y + HEADER.h + 8) - 8,
};

/** Archivo at 85% width: about this many ems per character, averaged over real sentences. */
const CHAR_EM = 0.45;
/** Words wrap early, so a line holds a bit less than its width allows. */
const WRAP_LOSS = 0.88;
const LINE_HEIGHT = 1.12;

/** Lines `chars` characters take at `font` px in `width`. */
export function linesFor(chars: number, font: number, width: number): number {
  const perLine = Math.max(1, Math.floor((width / (font * CHAR_EM)) * WRAP_LOSS));
  return Math.max(1, Math.ceil(chars / perLine));
}

/** The biggest font from MIN_FONT to `max` that fits `chars` characters in the box, or MIN_FONT. */
export function fitFont(chars: number, w: number, h: number, max = MAX_FONT): number {
  for (let f = max; f > MIN_FONT; f -= 1) {
    if (linesFor(chars, f, w) * f * LINE_HEIGHT <= h) return f;
  }
  return MIN_FONT;
}

/** Whether `chars` fit at MIN_FONT: what the layout tests check for the longest answer. */
export const fitsAtMin = (chars: number, w: number, h: number): boolean =>
  linesFor(chars, MIN_FONT, w) * MIN_FONT * LINE_HEIGHT <= h;

export { LINE_HEIGHT };

/** Room inside a slip for its text, after padding and the strip for votes, stars or authors. */
export interface Slip {
  box: Box;
  text: Box;
  /** The strip under the text for votes, stars and the author. */
  meta: Box;
}

const PAD = 10;
const META = 28;

function slip(box: Box): Slip {
  return {
    box,
    text: { x: box.x + PAD, y: box.y + PAD, w: box.w - PAD * 2, h: box.h - PAD * 2 - META },
    meta: { x: box.x + PAD, y: box.y + box.h - PAD - META, w: box.w - PAD * 2, h: META },
  };
}

/**
 * n boxes in `cols` columns filling `area`. Rows are at most `maxH` tall; a shorter block is
 * centered, so a few answers read as cards rather than tall strips.
 */
function grid(area: Box, n: number, cols: number, gap = GAP, maxH = Infinity): Box[] {
  const rows = Math.ceil(n / cols);
  const w = (area.w - gap * (cols - 1)) / cols;
  const h = Math.min(maxH, (area.h - gap * (rows - 1)) / rows);
  const top = area.y + (area.h - (h * rows + gap * (rows - 1))) / 2;
  return Array.from({ length: n }, (_, i) => ({
    x: area.x + (i % cols) * (w + gap),
    y: top + Math.floor(i / cols) * (h + gap),
    w,
    h,
  }));
}

/** Columns for a gallery of n: wide slips for a few, 5 across for 16 or more. */
const galleryCols = (n: number): number => (n <= 2 ? n : n <= 4 ? 2 : n <= 6 ? 3 : n <= 12 ? 4 : 5);

/** Up to 20 answers in a grid, filling the body. */
export function galleryLayout(n: number, area: Box = BODY): Slip[] {
  if (n === 0) return [];
  return grid(area, n, galleryCols(n), GAP, 380).map(slip);
}

/** The width of the "vs" between answers in a matchup. */
export const VS = 64;

/** Matchups side by side: each group is a row of 2 or 3 answers with "vs" between them. */
export interface MatchupBox {
  box: Box;
  slips: Slip[];
}

/** Groups of 2 or 3 answers (up to 6 matchups, or 7 crews dealt as 2, 2, 3). */
export function matchupLayout(sizes: readonly number[], area: Box = BODY): MatchupBox[] {
  const g = sizes.length;
  if (g === 0) return [];
  const cols = g === 1 ? 1 : g <= 4 ? 2 : 3;
  return grid(area, g, cols, GAP * 3, 380).map((box, i) => {
    const size = sizes[i]!;
    const w = (box.w - VS * (size - 1)) / size;
    return {
      box,
      slips: Array.from({ length: size }, (_, j) =>
        slip({ x: box.x + j * (w + VS), y: box.y, w, h: box.h }),
      ),
    };
  });
}

/** Fake History's list: two columns of rows; at the reveal a gutter shows authors and fooled. */
export interface PickRow {
  box: Box;
  text: Box;
  gutter: Box;
}

export const PICK_GUTTER = 150;

export function pickListLayout(n: number, area: Box = BODY): PickRow[] {
  if (n === 0) return [];
  const cols = n <= 6 ? 1 : 2;
  return grid(area, n, cols, 6, 120).map((box) => ({
    box,
    text: { x: box.x + 16, y: box.y + 4, w: box.w - 32 - PICK_GUTTER, h: box.h - 8 },
    gutter: { x: box.x + box.w - 16 - PICK_GUTTER, y: box.y + 4, w: PICK_GUTTER, h: box.h - 8 },
  }));
}

/** The standings rail beside the board: rows that stay readable at 20. */
export interface RailLayout {
  cols: number;
  rows: number;
  rowH: number;
  font: number;
  cells: Box[];
}

/** The share of the board's center band the rail gets; GUS and the round take the rest. */
export const RAIL_SHARE = 0.7;

/** Where the rail sits in the board's center band. */
export function railBox(center: Box): Box {
  const w = center.w * RAIL_SHARE;
  return { x: center.x + center.w - w - 12, y: center.y + 10, w, h: center.h - 20 };
}

/** Rows of at most 5, filling columns left to right, so 20 is a 4×5 table. */
export function railLayout(n: number, box: Box): RailLayout {
  const rows = Math.max(1, Math.min(n, 5));
  const cols = Math.max(1, Math.ceil(n / rows));
  const w = (box.w - 8 * (cols - 1)) / cols;
  const h = (box.h - 6 * (rows - 1)) / rows;
  const cells = Array.from({ length: n }, (_, i) => ({
    x: box.x + Math.floor(i / rows) * (w + 8),
    y: box.y + (i % rows) * (h + 6),
    w,
    h,
  }));
  return { cols, rows, rowH: h, font: Math.min(40, h * 0.66), cells };
}

export const LONGEST_ANSWER = ANSWER_MAX;

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export const insideStage = (b: Box): boolean =>
  b.x >= 0 && b.y >= 0 && b.x + b.w <= STAGE_W && b.y + b.h <= STAGE_H;
