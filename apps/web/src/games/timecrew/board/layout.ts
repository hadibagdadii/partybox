/**
 * Board geometry for the TV: pure functions of the screen size, no DOM.
 *
 * The loop is drawn as two lanes. The top lane runs Dinosaur, Egypt, Baghdad from left to right;
 * the bottom lane runs Medieval, Wild West, Future from right to left; connectors at the ends close
 * the loop. Each lane has an outer strip for the shortcut spaces and a deep band of cells reaching
 * toward the center band, where GUS and the standings sit.
 *
 * Every space owns a cell, and cells never overlap. Pawns sharing a space are packed inside that
 * space's cell, so pawns can never overlap, whatever the crowd.
 */
import { BOARD, ERAS, type Era, type Space } from '@partybox/timecrew/client';
import { boardShape } from '../tokens';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export type Lane = 'top' | 'bottom';

export interface SpaceSpot {
  id: string;
  era: Era;
  type: Space['type'];
  shortcut: boolean;
  lane: Lane;
  /** Tile center. */
  x: number;
  y: number;
  /** Where crowds fan out. Cells partition the board. */
  cell: Box;
}

export interface EraRegion {
  era: Era;
  lane: Lane;
  box: Box;
}

export interface BoardLayout {
  width: number;
  height: number;
  pitch: number;
  /** Tile edge length. */
  tile: number;
  /** A lone pawn's diameter. */
  pawn: number;
  spaces: SpaceSpot[];
  byId: Map<string, SpaceSpot>;
  eras: EraRegion[];
  /** The band between the lanes for GUS and the standings. */
  center: Box;
  /** Where the loop wraps from one lane to the other: [top end, bottom start] on each side. */
  connectors: { left: [Point, Point]; right: [Point, Point] };
}

export const TOP_ERAS: readonly Era[] = ERAS.slice(0, 3);
export const BOTTOM_ERAS: readonly Era[] = ERAS.slice(3);

const mainOf = (era: Era) => BOARD.filter((s) => s.era === era && !s.shortcut);

/** True when two boxes share area; touching edges (within rounding) do not count. */
export function boxesOverlap(a: Box, b: Box, eps = 1e-6): boolean {
  return (
    a.x + eps < b.x + b.w && b.x + eps < a.x + a.w && a.y + eps < b.y + b.h && b.y + eps < a.y + a.h
  );
}

export function boardLayout(width: number, height: number): BoardLayout {
  const mx = width * boardShape.marginX;
  const my = height * boardShape.marginY;
  const strip = height * boardShape.strip;
  const centerH = height * boardShape.center;
  const laneW = width - 2 * mx;
  const perLane = TOP_ERAS.reduce((n, era) => n + mainOf(era).length, 0);
  const pitch = laneW / perLane;
  const tile = pitch * boardShape.tile;
  const gap = (pitch - tile) / 2;
  const centerTop = (height - centerH) / 2;
  const centerBottom = centerTop + centerH;

  const spaces: SpaceSpot[] = [];
  const eras: EraRegion[] = [];

  const lane = (lane: Lane, laneEras: readonly Era[]) => {
    const top = lane === 'top';
    const stripY = top ? my : height - my - strip;
    const cellY = top ? my + strip : centerBottom;
    const cellH = top ? centerTop - cellY : height - my - strip - centerBottom;
    const tileY = top ? cellY + gap + tile / 2 : cellY + cellH - gap - tile / 2;
    /** Left edge of the slot at lane index i, in the lane's direction of travel. */
    const slotX = (i: number) => (top ? mx + pitch * i : width - mx - pitch * (i + 1));
    let i = 0;
    for (const era of laneEras) {
      const main = mainOf(era);
      const first = i;
      for (const space of main) {
        const x = slotX(i);
        spaces.push({
          id: space.id,
          era,
          type: space.type,
          shortcut: false,
          lane,
          x: x + pitch / 2,
          y: tileY,
          cell: { x, y: cellY, w: pitch, h: cellH },
        });
        i += 1;
      }
      const shortcut = BOARD.find((s) => s.era === era && s.shortcut);
      if (shortcut) {
        // The shortcut runs alongside spaces 4 to 6 (the ones it skips), in the outer strip.
        const skipped = [3, 4, 5].map((k) => slotX(first + k));
        const x = Math.min(...skipped);
        spaces.push({
          id: shortcut.id,
          era,
          type: shortcut.type,
          shortcut: true,
          lane,
          x: x + (3 * pitch) / 2,
          y: stripY + strip / 2,
          cell: { x, y: stripY, w: 3 * pitch, h: strip },
        });
      }
      const xs = [slotX(first), slotX(i - 1)];
      const x = Math.min(...xs);
      eras.push({
        era,
        lane,
        box: { x, y: top ? my : centerBottom, w: pitch * main.length, h: strip + cellH },
      });
    }
  };
  lane('top', TOP_ERAS);
  lane('bottom', BOTTOM_ERAS);

  const byId = new Map(spaces.map((s) => [s.id, s]));
  const at = (id: string) => byId.get(id)!;
  const lastTop = at(`${TOP_ERAS.at(-1)}-${mainOf(TOP_ERAS.at(-1)!).length}`);
  const firstBottom = at(`${BOTTOM_ERAS[0]}-1`);
  const lastBottom = at(`${BOTTOM_ERAS.at(-1)}-${mainOf(BOTTOM_ERAS.at(-1)!).length}`);
  const firstTop = at(`${TOP_ERAS[0]}-1`);

  return {
    width,
    height,
    pitch,
    tile,
    pawn: pitch * boardShape.pawn,
    spaces,
    byId,
    eras,
    center: { x: mx, y: centerTop, w: laneW, h: centerH },
    connectors: {
      right: [
        { x: lastTop.x, y: lastTop.y },
        { x: firstBottom.x, y: firstBottom.y },
      ],
      left: [
        { x: lastBottom.x, y: lastBottom.y },
        { x: firstTop.x, y: firstTop.y },
      ],
    },
  };
}

export interface Fan {
  /** Slot pitch: a pawn's diameter plus its share of the gap. */
  slot: number;
  points: Point[];
}

/**
 * Packs n pawns into a cell: the largest grid that holds them, slots nearest the tile first.
 * A lone pawn sits on the tile at full size.
 */
export function fan(spot: Pick<SpaceSpot, 'x' | 'y' | 'cell'>, n: number, max: number): Fan {
  const anchor = { x: spot.x, y: spot.y };
  if (n <= 1) return { slot: max, points: n ? [anchor] : [] };
  const { cell } = spot;
  let slot = Math.min(max, cell.w, cell.h);
  let cols = 1;
  let rows = 1;
  for (; slot > 1; slot -= 0.25) {
    cols = Math.floor(cell.w / slot);
    rows = Math.floor(cell.h / slot);
    if (cols * rows >= n) break;
  }
  const x0 = cell.x + (cell.w - cols * slot) / 2 + slot / 2;
  const y0 = cell.y + (cell.h - rows * slot) / 2 + slot / 2;
  const slots: Point[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) slots.push({ x: x0 + c * slot, y: y0 + r * slot });
  }
  const dist = (p: Point) => Math.hypot(p.x - anchor.x, p.y - anchor.y);
  // Nearest the tile first; ties read left to right, then outward.
  slots.sort((a, b) => dist(a) - dist(b) || a.x - b.x || a.y - b.y);
  const points = slots.slice(0, n);
  // Rows read top to bottom, left to right, so pawn order is stable as a crowd grows.
  points.sort((a, b) => a.y - b.y || a.x - b.x);
  return { slot, points };
}

export interface PawnPose {
  x: number;
  y: number;
  /** Diameter. */
  size: number;
  /** Few enough on the space for a name label. */
  labelled: boolean;
}

/** The share of a slot a pawn fills; the rest is breathing room. */
export const PAWN_FILL = 0.9;

/**
 * Where every pawn stands, given who is on which space. `order` fixes who takes which slot, so
 * a crowd never reshuffles.
 */
export function pawnPoses(
  layout: BoardLayout,
  spaceOf: ReadonlyMap<string, string>,
  order: readonly string[],
): Map<string, PawnPose> {
  const groups = new Map<string, string[]>();
  for (const id of order) {
    const space = spaceOf.get(id);
    if (!space) continue;
    const list = groups.get(space) ?? [];
    list.push(id);
    groups.set(space, list);
  }
  const poses = new Map<string, PawnPose>();
  for (const [spaceId, ids] of groups) {
    const spot = layout.byId.get(spaceId);
    if (!spot) continue;
    const { slot, points } = fan(spot, ids.length, layout.pawn);
    ids.forEach((id, i) => {
      const p = points[i]!;
      poses.set(id, { x: p.x, y: p.y, size: slot * PAWN_FILL, labelled: ids.length <= 2 });
    });
  }
  return poses;
}
