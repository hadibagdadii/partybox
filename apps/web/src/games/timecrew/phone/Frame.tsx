import type { ReactNode } from 'react';
import { colors } from '../tokens';

/**
 * A screen: content that scrolls, and a dock for the main action at the bottom, in thumb reach.
 * The phone sizes itself to the visible viewport, so the dock stays above the keyboard.
 */
export function Frame({ children, dock }: { children: ReactNode; dock?: ReactNode }) {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4">
        {children}
      </div>
      {dock && (
        <div
          className="flex flex-col gap-2 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3"
          style={{ background: colors.consoleDeep, boxShadow: `0 -1px 0 ${colors.panelEdge}` }}
          data-testid="dock"
        >
          {dock}
        </div>
      )}
    </>
  );
}
