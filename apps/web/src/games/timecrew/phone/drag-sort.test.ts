import { describe, expect, it } from 'vitest';
import { indexAt, moveIndex } from './drag-sort';
import { previewOffset } from './useDragSort';

const rows = [0, 1, 2, 3].map((i) => ({ top: i * 70, height: 64 }));

describe('Timeline Sort reorder math', () => {
  it('moves one item and keeps the rest in order', () => {
    expect(moveIndex(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveIndex(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveIndex(['a', 'b'], 5, 0)).toEqual(['a', 'b']);
  });

  it('lands a row past every middle it crossed', () => {
    expect(indexAt(32, rows, 0)).toBe(0);
    expect(indexAt(32 + 150, rows, 0)).toBe(2);
    expect(indexAt(500, rows, 0)).toBe(3);
    expect(indexAt(-50, rows, 3)).toBe(0);
  });

  it('slides the rows in between to preview the drop', () => {
    const down = { index: 0, dy: 150, to: 2, shift: 70 };
    expect([0, 1, 2, 3].map((i) => previewOffset(i, down))).toEqual([0, -70, -70, 0]);
    const up = { index: 3, dy: -150, to: 1, shift: 70 };
    expect([0, 1, 2, 3].map((i) => previewOffset(i, up))).toEqual([0, 70, 70, 0]);
    expect(previewOffset(1, null)).toBe(0);
  });
});
