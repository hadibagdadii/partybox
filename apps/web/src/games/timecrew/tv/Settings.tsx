/**
 * The TV's gear menu: GUS and sounds, skipping a stuck mission, ending the game, and a new room.
 * Everything that would hurt if tapped by accident asks first. Hiding an answer happens on the
 * answers themselves; the menu says so.
 */
import { theme } from '@partybox/timecrew/client';
import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { herald, useHeraldState, useVoices } from '../../../lib/herald';
import { colors } from '../tokens';
import { enableGus } from './herald';
import { textFont } from './parts';
import { tvSounds, useTvSoundState } from './sound';

const press =
  'transition-transform duration-150 ease-out active:scale-[0.96] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2';
const buttonBase = `${press} self-start min-h-14 rounded-full px-7 font-semibold`;
const rowClass = 'flex min-h-14 items-center gap-4';
const checkClass = 'h-9 w-9 shrink-0';
const quiet = { boxShadow: `inset 0 0 0 3px ${colors.panelEdge}`, outlineColor: colors.glow };

type Confirming = 'skip' | 'end' | 'newRoom' | null;

/** One action that asks before it runs. */
function Guarded({
  id,
  label,
  question,
  confirming,
  setConfirming,
  run,
  danger,
}: {
  id: Exclude<Confirming, null>;
  label: string;
  question: string;
  confirming: Confirming;
  setConfirming: (c: Confirming) => void;
  run: () => void;
  danger?: boolean;
}) {
  if (confirming !== id) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(id)}
        className={buttonBase}
        style={danger ? { ...quiet, boxShadow: `inset 0 0 0 3px ${colors.signal}` } : quiet}
      >
        {label}
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-label={question} className="flex flex-col gap-3">
      <p>{question}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            setConfirming(null);
            run();
          }}
          className={buttonBase}
          style={{ background: colors.signal, color: colors.ink, outlineColor: colors.glow }}
        >
          {label}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(null)}
          className={buttonBase}
          style={quiet}
        >
          {theme.tv.cancel}
        </button>
      </div>
    </div>
  );
}

export function TimecrewSettings({
  newRoom,
  endGame,
  skipStage,
  canSkip,
  canHide,
}: {
  newRoom?: () => void;
  endGame?: () => void;
  skipStage?: () => void;
  /** A mission or duel is running, so there is a stage to skip. */
  canSkip: boolean;
  canHide: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const gear = useRef<HTMLButtonElement>(null);
  const { enabled, muted, voiceURI } = useHeraldState();
  const { muted: soundMuted } = useTvSoundState();
  const voices = useVoices();
  const close = () => {
    setOpen(false);
    setConfirming(null);
    gear.current?.focus();
  };
  const guarded: ReactNode[] = [];
  const g = { confirming, setConfirming };
  if (skipStage && canSkip) {
    guarded.push(
      <Guarded
        key="skip"
        id="skip"
        label={theme.tv.skip}
        question={theme.tv.skipConfirm}
        run={skipStage}
        {...g}
      />,
    );
  }
  if (endGame) {
    guarded.push(
      <Guarded
        key="end"
        id="end"
        label={theme.tv.endGame}
        question={theme.tv.endConfirm}
        run={endGame}
        danger
        {...g}
      />,
    );
  }
  if (newRoom) {
    guarded.push(
      <Guarded
        key="new"
        id="newRoom"
        label={theme.tv.newRoom}
        question={theme.tv.newRoomConfirm}
        run={newRoom}
        {...g}
      />,
    );
  }
  return (
    <div
      className="relative"
      style={{ fontFamily: textFont }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close();
      }}
    >
      <button
        ref={gear}
        type="button"
        aria-expanded={open}
        aria-label={theme.tv.settings}
        onClick={() => (open ? close() : setOpen(true))}
        className={`${press} grid h-16 w-16 place-items-center rounded-full`}
        style={{
          color: colors.mint,
          background: 'rgba(7,27,33,.7)',
          boxShadow: `inset 0 0 0 2px ${colors.panelEdge}`,
          outlineColor: colors.glow,
        }}
      >
        <svg viewBox="-12 -12 24 24" width={34} height={34} aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth={2}>
            <circle r={3.5} />
            <path d="M0-10v3M0 7v3M-10 0h3M7 0h3M-7-7l2 2M5 5l2 2M-7 7l2-2M5-5l2-2" />
            <circle r={6.5} />
          </g>
        </svg>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={theme.tv.settings}
          className="absolute right-0 top-20 z-[200] flex w-[600px] flex-col gap-4 rounded-[28px] p-7 text-[28px]"
          style={{
            background: colors.consoleDeep,
            color: colors.paper,
            boxShadow: `0 0 0 2px ${colors.panelEdge}, 0 30px 60px -20px rgba(0,0,0,.9)`,
          }}
        >
          {!enabled && (
            <button
              type="button"
              onClick={enableGus}
              className={buttonBase}
              style={{ background: colors.mint, color: colors.ink, outlineColor: colors.glow }}
            >
              {theme.tv.enable}
            </button>
          )}
          <label className={rowClass}>
            <input
              type="checkbox"
              checked={muted}
              onChange={(e) => herald.setMuted(e.target.checked)}
              className={checkClass}
              style={{ accentColor: colors.brass }}
            />
            {theme.tv.muteGus}
          </label>
          <label className={rowClass}>
            <input
              type="checkbox"
              checked={soundMuted}
              onChange={(e) => tvSounds.setMuted(e.target.checked)}
              className={checkClass}
              style={{ accentColor: colors.brass }}
            />
            {theme.tv.muteSounds}
          </label>
          <label className="flex flex-col gap-2">
            {theme.tv.voice}
            <select
              value={voiceURI ?? ''}
              onChange={(e) => herald.setVoice(e.target.value || null)}
              className="min-h-14 rounded-2xl px-3 text-[26px]"
              style={{ background: colors.panel, color: colors.paper }}
            >
              <option value="">{theme.tv.defaultVoice}</option>
              {voices.map((v) => (
                <option key={v.uri} value={v.uri}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>
          {canHide && <p style={{ color: colors.paperDim }}>{theme.tv.hideHint}</p>}
          {guarded}
          <Link to="/about" className="self-start underline" style={{ color: colors.mint }}>
            {theme.tv.about}
          </Link>
        </div>
      )}
    </div>
  );
}
