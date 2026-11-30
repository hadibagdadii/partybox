/**
 * Hiding an answer from the TV: tap it on screen during a ballot, the pick list or a reveal, then
 * confirm. Answers become buttons only while the host can hide them.
 */
import { theme } from '@partybox/timecrew/client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { colors } from '../tokens';
import { answerStyle, textFont } from './parts';

interface HideApi {
  canHide: boolean;
  ask: (answerId: string, text: string) => void;
}

const HideContext = createContext<HideApi>({ canHide: false, ask: () => undefined });

export const useHide = () => useContext(HideContext);

const pressable =
  'block h-full w-full text-left transition-transform duration-150 ease-out active:scale-[0.96] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4';

export function HideProvider({
  hideAnswer,
  active,
  children,
}: {
  hideAnswer?: (answerId: string) => void;
  /** Whether answers on screen can be hidden right now. */
  active: boolean;
  children: ReactNode;
}) {
  const [asking, setAsking] = useState<{ id: string; text: string } | null>(null);
  const canHide = active && !!hideAnswer;
  useEffect(() => {
    if (!canHide) setAsking(null);
  }, [canHide]);
  const api: HideApi = { canHide, ask: (id, text) => setAsking({ id, text }) };
  return (
    <HideContext.Provider value={api}>
      {children}
      {asking && hideAnswer && (
        <HideConfirm
          text={asking.text}
          onHide={() => {
            hideAnswer(asking.id);
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </HideContext.Provider>
  );
}

/** One answer on screen; a button that asks to hide it when the host may. */
export function Hideable({
  answerId,
  text,
  children,
}: {
  answerId: string;
  text: string;
  children: ReactNode;
}) {
  const { canHide, ask } = useHide();
  if (!canHide) return <>{children}</>;
  return (
    <button
      type="button"
      data-answer-id={answerId}
      aria-label={theme.screens.hide(text)}
      onClick={() => ask(answerId, text)}
      className={pressable}
      style={{ outlineColor: colors.glow }}
    >
      {children}
    </button>
  );
}

function HideConfirm({
  text,
  onHide,
  onCancel,
}: {
  text: string;
  onHide: () => void;
  onCancel: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  const button =
    'min-h-16 rounded-full px-8 text-[30px] font-semibold transition-transform duration-150 ease-out active:scale-[0.96] focus-visible:outline focus-visible:outline-4';
  return (
    <div
      className="absolute inset-0 z-[300] grid place-items-center"
      style={{ background: 'rgba(7,27,33,.72)' }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <div
        role="alertdialog"
        aria-label={theme.tv.hideConfirm}
        className="flex w-[880px] flex-col gap-6 rounded-[32px] p-10"
        style={{ background: colors.consoleDeep, color: colors.paper, fontFamily: textFont }}
      >
        <p className="text-[38px] font-semibold">{theme.tv.hideConfirm}</p>
        <p
          className="rounded-2xl px-6 py-4"
          style={{ ...answerStyle(32), background: colors.paper, color: colors.ink }}
        >
          {text}
        </p>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={onHide}
            className={button}
            style={{ background: colors.signal, color: colors.ink, outlineColor: colors.glow }}
          >
            {theme.tv.hide}
          </button>
          <button
            ref={cancel}
            type="button"
            onClick={onCancel}
            className={button}
            style={{ boxShadow: `inset 0 0 0 3px ${colors.panelEdge}`, outlineColor: colors.glow }}
          >
            {theme.tv.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
