import { useEffect } from 'react';

/**
 * Tracks the visual viewport, the part of the page the on-screen keyboard leaves visible, in the
 * CSS variables `--tc-vvh` (height) and `--tc-vvt` (offset). iPhone Safari keeps the layout
 * viewport full height under the keyboard, so a screen sized to these keeps its dock in view.
 */
export function useKeyboardSafe(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement.style;
    if (!vv) return;
    const update = () => {
      root.setProperty('--tc-vvh', `${vv.height}px`);
      root.setProperty('--tc-vvt', `${vv.offsetTop}px`);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.removeProperty('--tc-vvh');
      root.removeProperty('--tc-vvt');
    };
  }, []);
}
