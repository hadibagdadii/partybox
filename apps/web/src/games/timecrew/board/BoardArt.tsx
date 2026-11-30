import { theme } from '@partybox/timecrew/client';
import { memo } from 'react';
import { colors, eraPalettes } from '../tokens';
import { EraBackdrop } from './art/EraBackdrop';
import { SpaceTile } from './art/SpaceTile';
import type { BoardLayout, SpaceSpot } from './layout';

/** Where an era's landmark and name go, away from its tiles. */
function eraParts(layout: BoardLayout, era: BoardLayout['eras'][number]) {
  const { box, lane } = era;
  const strip = layout.spaces.find((s) => s.lane === lane && s.shortcut)?.cell.h ?? 0;
  const tileEdge = layout.tile / 2 + (layout.pitch - layout.tile) / 2;
  const sample = layout.spaces.find((s) => s.era === era.era && !s.shortcut)!;
  const top = lane === 'top';
  const scene = top
    ? { x: box.x, y: sample.y + tileEdge, w: box.w, h: box.y + box.h - sample.y - tileEdge }
    : { x: box.x, y: box.y, w: box.w, h: sample.y - tileEdge - box.y };
  const hasShortcut = layout.spaces.some((s) => s.era === era.era && s.shortcut);
  // The plate sits in the outer strip, clear of the shortcut, which runs alongside spaces 4 to 6.
  const span = hasShortcut ? layout.pitch * 3 : box.w * 0.9;
  const first = layout.byId.get(`${era.era}-1`)!;
  const third = layout.byId.get(`${era.era}-3`)!;
  const plateX = hasShortcut ? (first.x + third.x) / 2 : box.x + box.w / 2;
  const name = theme.eras[era.era].name;
  const size = Math.min(strip * 0.34, span / (name.length * 0.78));
  const stripY = top ? box.y + strip / 2 : box.y + box.h - strip / 2;
  return { scene, plate: { x: plateX, y: stripY, size }, name };
}

const loopOf = (layout: BoardLayout, lane: 'top' | 'bottom') =>
  layout.spaces.filter((s) => s.lane === lane && !s.shortcut);

function trackPath(layout: BoardLayout): string {
  const top = loopOf(layout, 'top');
  const bottom = loopOf(layout, 'bottom');
  const reach = layout.pitch * 0.5 + layout.width * 0.02;
  const line = (spots: SpaceSpot[]) => spots.map((s) => `L${s.x} ${s.y}`).join('');
  const a = top.at(-1)!;
  const b = bottom[0]!;
  const c = bottom.at(-1)!;
  const d = top[0]!;
  return [
    `M${d.x} ${d.y}`,
    line(top),
    `C${a.x + reach} ${a.y} ${b.x + reach} ${b.y} ${b.x} ${b.y}`,
    line(bottom),
    `C${c.x - reach} ${c.y} ${d.x - reach} ${d.y} ${d.x} ${d.y}`,
  ].join('');
}

function shortcutPaths(layout: BoardLayout): string[] {
  return layout.spaces
    .filter((s) => s.shortcut)
    .map((s) => {
      const from = layout.byId.get(`${s.era}-3`)!;
      const to = layout.byId.get(`${s.era}-7`)!;
      return `M${from.x} ${from.y}L${s.x} ${s.y}L${to.x} ${to.y}`;
    });
}

/** The static board: era panels, the track and every tile. Drawn once per screen size. */
export const BoardArt = memo(function BoardArt({ layout }: { layout: BoardLayout }) {
  const { width: W, height: H } = layout;
  const track = Math.max(3, layout.pitch * 0.09);
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden="true"
    >
      <rect width={W} height={H} fill={colors.console} />
      {layout.eras.map((era) => {
        const parts = eraParts(layout, era);
        return (
          <EraBackdrop key={era.era} id={`era-${era.era}`} era={era.era} box={era.box} {...parts} />
        );
      })}
      <rect
        x={layout.center.x}
        y={layout.center.y + layout.pitch * 0.12}
        width={layout.center.w}
        height={layout.center.h - layout.pitch * 0.24}
        rx={layout.pitch * 0.3}
        fill={colors.consoleDeep}
        opacity={0.6}
      />
      <path
        d={trackPath(layout)}
        fill="none"
        stroke={colors.consoleDeep}
        strokeWidth={track * 3}
        strokeLinejoin="round"
        opacity={0.55}
      />
      <path
        d={trackPath(layout)}
        fill="none"
        stroke={colors.mint}
        strokeWidth={track}
        strokeLinejoin="round"
        strokeDasharray={`${track * 2} ${track * 2}`}
      />
      {shortcutPaths(layout).map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={colors.mint}
          strokeWidth={track}
          strokeDasharray={`${track} ${track * 2.5}`}
          strokeLinecap="round"
        />
      ))}
      {layout.spaces.map((s) => (
        <SpaceTile
          key={s.id}
          x={s.x}
          y={s.y}
          size={s.shortcut ? layout.tile * 0.92 : layout.tile}
          type={s.type}
          fill={eraPalettes[s.era].tile}
          shortcut={s.shortcut}
        />
      ))}
    </svg>
  );
});
