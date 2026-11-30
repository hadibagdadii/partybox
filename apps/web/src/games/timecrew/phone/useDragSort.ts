import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
  type PointerEvent,
} from 'react';
import { indexAt, moveIndex, type RowBox } from './drag-sort';

interface Drag {
  from: number;
  startY: number;
  rows: RowBox[];
}

/** The lifted row, how far it has moved, and where it would land if let go now. */
export interface DragState {
  index: number;
  dy: number;
  to: number;
  /** How far the other rows slide to make room: the lifted row's height plus the gap. */
  shift: number;
}

/** How far row `i` slides while another is dragged, so the list previews the drop. */
export function previewOffset(i: number, d: DragState | null): number {
  if (!d || i === d.index) return 0;
  if (d.index < d.to && i > d.index && i <= d.to) return -d.shift;
  if (d.index > d.to && i >= d.to && i < d.index) return d.shift;
  return 0;
}

const landing = (d: Drag, y: number): number => {
  const row = d.rows[d.from];
  if (!row) return d.from;
  return indexAt(row.top + row.height / 2 + (y - d.startY), d.rows, d.from);
};

const shiftOf = (d: Drag): number => {
  const a = d.rows[0];
  const b = d.rows[1];
  const gap = a && b ? b.top - (a.top + a.height) : 0;
  return (d.rows[d.from]?.height ?? 0) + gap;
};

/**
 * Drag to reorder by a handle. Touch events drive it on phones (the handle has
 * `touch-action: none`, so the page does not scroll instead); pointer events drive it with a mouse.
 * Rows are measured once when a drag starts.
 */
export function useDragSort<T>(items: readonly T[], onChange: (next: T[]) => void) {
  const rowEls = useRef<(HTMLElement | null)[]>([]);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const latest = useRef({ items, onChange });
  useEffect(() => {
    latest.current = { items, onChange };
  });

  const start = useCallback((index: number, y: number) => {
    const rows = rowEls.current.map((el) => {
      const r = el?.getBoundingClientRect();
      return { top: r?.top ?? 0, height: r?.height ?? 0 };
    });
    drag.current = { from: index, startY: y, rows };
    setDragging({ index, dy: 0, to: index, shift: shiftOf(drag.current) });
  }, []);

  const move = useCallback((y: number) => {
    const d = drag.current;
    if (!d) return;
    setDragging({ index: d.from, dy: y - d.startY, to: landing(d, y), shift: shiftOf(d) });
  }, []);

  const end = useCallback((y: number | null) => {
    const d = drag.current;
    drag.current = null;
    setDragging(null);
    if (!d || y === null) return;
    const to = landing(d, y);
    if (to !== d.from) latest.current.onChange(moveIndex(latest.current.items, d.from, to));
  }, []);

  const lastY = useRef<number | null>(null);
  const handleProps = (index: number) => ({
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      lastY.current = t.clientY;
      start(index, t.clientY);
    },
    onTouchMove: (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      lastY.current = t.clientY;
      move(t.clientY);
    },
    onTouchEnd: () => end(lastY.current),
    onTouchCancel: () => end(null),
    onPointerDown: (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      lastY.current = e.clientY;
      start(index, e.clientY);
    },
    onPointerMove: (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      lastY.current = e.clientY;
      move(e.clientY);
    },
    onPointerUp: (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      end(e.clientY);
    },
    onPointerCancel: () => end(null),
  });

  const rowRef = (index: number) => (el: HTMLElement | null) => {
    rowEls.current[index] = el;
  };

  return { dragging, handleProps, rowRef };
}
