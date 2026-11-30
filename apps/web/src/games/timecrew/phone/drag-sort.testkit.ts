import { fireEvent, screen } from '@testing-library/react';

const ROW = 70;

/**
 * Drags row `from` to `to` with touch events on its handle. jsdom has no layout, so each row is
 * given a box first: 64 px tall, 70 px apart.
 */
export function drag(from: number, to: number): void {
  screen.getAllByTestId('sort-row').forEach((row, i) => {
    row.getBoundingClientRect = () =>
      ({
        top: i * ROW,
        height: 64,
        bottom: i * ROW + 64,
        left: 0,
        right: 300,
        width: 300,
        x: 0,
        y: i * ROW,
        toJSON: () => ({}),
      }) as DOMRect;
  });
  const handle = screen.getAllByTestId('sort-handle')[from]!;
  const y0 = from * ROW + 32;
  const y1 = y0 + (to - from) * ROW + (to > from ? 10 : -10);
  fireEvent.touchStart(handle, { touches: [{ clientY: y0, clientX: 10 }] });
  fireEvent.touchMove(handle, { touches: [{ clientY: (y0 + y1) / 2, clientX: 10 }] });
  fireEvent.touchMove(handle, { touches: [{ clientY: y1, clientX: 10 }] });
  fireEvent.touchEnd(handle, { touches: [] });
}
