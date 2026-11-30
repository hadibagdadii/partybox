import { act, cleanup, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TimecrewBoardScreen } from '../TimecrewTv';
import { buildMoment } from './scenarios';
import { sceneFromView, sceneKey } from './scene';
import { BoardFeed } from './useBoardMotion';

vi.mock('../../../lib/socket', () => ({ getSocket: () => ({ emit: () => undefined }) }));

/** jsdom has no layout: give every element a TV-sized box so the board draws. */
const sizes = {
  clientWidth: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth'),
  clientHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight'),
};
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 1920,
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 1080,
  });
});
afterAll(() => {
  if (sizes.clientWidth)
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', sizes.clientWidth);
  if (sizes.clientHeight)
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', sizes.clientHeight);
});
afterEach(cleanup);

describe('reduced motion', () => {
  it('jumps straight to the real state and highlights what changed', () => {
    const m = buildMoment('hopAll', 20);
    const feed = new BoardFeed(m.before, { now: () => 0, reduced: true });
    feed.see(m.after[0]!.view);
    expect(feed.queue.idle).toBe(true);
    expect(sceneKey(feed.queue.scene)).toBe(sceneKey(sceneFromView(m.after[0]!.view)));
    expect(feed.queue.highlight?.ids.length).toBe(20);
  });

  it('draws the highlight ring on touched pawns and the anomaly, and nothing moves', () => {
    vi.useFakeTimers();
    try {
      const hop = buildMoment('hopAll', 4);
      const { rerender } = render(
        <TimecrewBoardScreen view={hop.before} code="TIME" motion={{ reduced: true }} />,
      );
      expect(screen.getAllByTestId('pawn-layer')).toHaveLength(1);
      rerender(
        <TimecrewBoardScreen view={hop.after[0]!.view} code="TIME" motion={{ reduced: true }} />,
      );
      expect(screen.getAllByTestId('pawn-highlight')).toHaveLength(4);
      expect(screen.getByTestId('timecrew-board').dataset.motion).toBe('idle');
      expect(screen.queryByTestId('effects')).toBeNull();
      expect(screen.getByTestId('camera').dataset.zoomed).toBe('false');
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      expect(screen.queryAllByTestId('pawn-highlight')).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves the anomaly at once with a highlight instead of a glitch', () => {
    const m = buildMoment('anomaly', 4);
    const { rerender } = render(
      <TimecrewBoardScreen view={m.before} code="TIME" motion={{ reduced: true }} />,
    );
    rerender(
      <TimecrewBoardScreen view={m.after[0]!.view} code="TIME" motion={{ reduced: true }} />,
    );
    expect(screen.getByTestId('anomaly').dataset.space).toBe('future-4');
  });
});

describe('board source', () => {
  /** Every board and TV file, read as text. */
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
      d.isDirectory()
        ? files(join(dir, d.name))
        : d.name.endsWith('.tsx')
          ? [join(dir, d.name)]
          : [],
    );
  const sources = files(join(__dirname, '..')).filter((f) => !f.endsWith('.test.tsx'));

  it('never mounts anything at opacity 0', () => {
    for (const file of sources) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/initial=\{\{[^}]*opacity:\s*0[,\s}]/);
    }
  });

  it('animates only transforms and opacity', () => {
    const allowed = new Set(['x', 'y', 'scale', 'scaleX', 'scaleY', 'rotate', 'opacity']);
    for (const file of sources) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/animate=\{\{([^}]*)\}\}/g)) {
        const keys = [...m[1]!.matchAll(/(\w+):/g)].map((k) => k[1]!);
        for (const key of keys) expect(allowed.has(key), `${file}: animates ${key}`).toBe(true);
      }
    }
  });
});
