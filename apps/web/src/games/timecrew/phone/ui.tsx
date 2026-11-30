import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { colors, fonts } from '../tokens';

export const textFont = fonts.text.join(',');
export const displayFont = fonts.display.join(',');

type Tone = 'go' | 'panel' | 'quiet';

const toneStyle: Record<Tone, CSSProperties> = {
  // Signal orange: the one thing the screen is waiting on.
  go: {
    background: colors.signal,
    color: colors.ink,
    boxShadow: `inset 0 2px 0 rgba(255,255,255,.35), inset 0 -4px 0 ${colors.signalDeep}, 0 8px 18px -10px rgba(0,0,0,.7)`,
  },
  panel: {
    background: colors.panel,
    color: colors.paper,
    boxShadow: `inset 0 0 0 2px ${colors.panelEdge}, inset 0 2px 0 rgba(255,255,255,.08)`,
  },
  quiet: {
    background: 'transparent',
    color: colors.paperDim,
    boxShadow: `inset 0 0 0 2px ${colors.panelEdge}`,
  },
};

/** A thumb-sized button, 56 px tall; it presses in a touch, and not at all under reduced motion. */
export function Btn({
  tone = 'panel',
  className = '',
  style,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`min-h-14 select-none rounded-[18px] px-5 text-lg font-bold [-webkit-tap-highlight-color:transparent] transition-[transform,opacity] duration-150 ease-out focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 active:scale-[0.96] disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100 ${className}`}
      style={{ ...toneStyle[tone], outlineColor: colors.glow, fontFamily: textFont, ...style }}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A bakelite panel. Radius 22 outside, so 16 px padding leaves 6 for anything inside. */
export function Panel({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`rounded-[22px] p-4 ${className}`}
      style={{
        background: colors.panel,
        boxShadow: `inset 0 0 0 2px ${colors.panelEdge}, 0 10px 24px -16px rgba(0,0,0,.8)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** A screen's heading: wide Archivo, balanced. */
export function Title({ children }: { children: ReactNode }) {
  return (
    <h2
      className="text-[26px] font-extrabold leading-[1.1] [font-stretch:118%] [text-wrap:balance]"
      style={{ color: colors.paper }}
    >
      {children}
    </h2>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="text-base leading-snug [text-wrap:pretty]" style={{ color: colors.paperDim }}>
      {children}
    </p>
  );
}

/** The prompt card: warm paper, like the GUS speech bubble on the TV. */
export function Prompt({ children }: { children: ReactNode }) {
  return (
    <p
      className="rounded-[18px] px-4 py-3 text-xl font-semibold leading-snug [text-wrap:pretty]"
      style={{ background: colors.paper, color: colors.ink }}
    >
      {children}
    </p>
  );
}

/** A small marker on an answer: "Yours", "Your crew's". */
export function Tag({ children, color = colors.mint }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-sm font-bold"
      style={{ background: color, color: colors.ink }}
    >
      {children}
    </span>
  );
}
