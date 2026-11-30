import { theme } from '@partybox/timecrew/client';
import { motion, useReducedMotion } from 'motion/react';
import { colors, ease } from '../../tokens';
import { Frame } from '../Frame';
import { legalOf, submitWith } from '../intents';
import { missionShown } from '../mission-view';
import type { ScreenProps } from '../types';
import { useDraft } from '../useDraft';
import { previewOffset, useDragSort } from '../useDragSort';
import { Btn, displayFont, Hint, Prompt, Title } from '../ui';
import { GusHint } from './Writing';

const p = theme.phone;

const parseOrder = (raw: string, ids: string[]): string[] => {
  try {
    const saved: unknown = JSON.parse(raw);
    if (
      Array.isArray(saved) &&
      saved.length === ids.length &&
      ids.every((id) => saved.includes(id))
    ) {
      return saved.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // No saved order yet.
  }
  return ids;
};

const Grip = () => (
  <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true">
    {[6, 12, 18].map((y) => (
      <g key={y}>
        <circle cx={8} cy={y} r={2} fill="currentColor" />
        <circle cx={16} cy={y} r={2} fill="currentColor" />
      </g>
    ))}
  </svg>
);

export function Sort({ view, send, busy, draftKey }: ScreenProps) {
  const reduced = useReducedMotion() ?? false;
  const shown = missionShown(view);
  const tiles = shown?.tiles ?? [];
  const ids = tiles.map((t) => t.id);
  const [raw, setRaw, clear] = useDraft(draftKey('order'), JSON.stringify(ids));
  const order = parseOrder(raw, ids);
  const setOrder = (next: string[]) => setRaw(JSON.stringify(next));
  const { dragging, handleProps, rowRef } = useDragSort(order, setOrder);
  if (!shown) return null;
  const label = (id: string) => tiles.find((t) => t.id === id)?.label ?? '';
  const swap = (i: number, j: number) => {
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
  };
  const action = submitWith(view.legalActions, { kind: 'order', ids: order });
  return (
    <Frame
      dock={
        <Btn
          tone="go"
          disabled={busy || !action}
          onClick={() =>
            action &&
            void send(action).then((r) => {
              if (r.ok) clear();
            })
          }
        >
          {p.send}
        </Btn>
      }
    >
      <Title>{theme.missions.timelineSort.name}</Title>
      <Hint>{p.sortTitle}</Hint>
      <p className="text-sm font-semibold" style={{ color: colors.mint }}>
        {p.earliest}
      </p>
      <ol className="flex flex-col gap-2" data-testid="sort-list">
        {order.map((id, i) => {
          const lifted = dragging?.index === i;
          // Rows make room under the finger; the lifted one follows it exactly.
          const offset = previewOffset(i, dragging);
          return (
            <motion.li
              key={id}
              ref={rowRef(i)}
              layout={!dragging && !reduced}
              animate={lifted ? undefined : { y: offset }}
              transition={{ duration: reduced ? 0 : 0.18, ease: ease.inOutCubic }}
              className="flex min-h-16 items-center gap-2 rounded-[18px] pl-1 pr-2"
              style={{
                background: lifted ? colors.paper : colors.panel,
                color: lifted ? colors.ink : colors.paper,
                boxShadow: `inset 0 0 0 2px ${lifted ? colors.brass : colors.panelEdge}`,
                ...(lifted ? { y: dragging.dy } : {}),
                zIndex: lifted ? 2 : 0,
                position: 'relative',
              }}
              data-testid="sort-row"
            >
              <span
                role="button"
                tabIndex={-1}
                aria-label={p.dragHandle(label(id))}
                className="grid h-14 w-12 shrink-0 cursor-grab touch-none place-items-center"
                style={{ color: colors.mint }}
                data-testid="sort-handle"
                {...handleProps(i)}
              >
                <Grip />
              </span>
              <span className="min-w-0 flex-1 text-lg font-semibold leading-snug">{label(id)}</span>
              <span className="flex shrink-0 flex-col">
                <button
                  type="button"
                  aria-label={p.moveUp(label(id))}
                  disabled={i === 0}
                  onClick={() => swap(i, i - 1)}
                  className="grid h-8 w-11 place-items-center rounded-[10px] disabled:opacity-30"
                >
                  ▲
                </button>
                <button
                  type="button"
                  aria-label={p.moveDown(label(id))}
                  disabled={i === order.length - 1}
                  onClick={() => swap(i, i + 1)}
                  className="grid h-8 w-11 place-items-center rounded-[10px] disabled:opacity-30"
                >
                  ▼
                </button>
              </span>
            </motion.li>
          );
        })}
      </ol>
      <p className="text-sm font-semibold" style={{ color: colors.mint }}>
        {p.latest}
      </p>
    </Frame>
  );
}

const PAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'] as const;
const MAX_DIGITS = 9;

/** The digit string after pressing `key`. */
export function padPress(value: string, key: (typeof PAD)[number]): string {
  if (key === 'back') return value.slice(0, -1);
  if (value.length >= MAX_DIGITS) return value;
  if (key === '.') return value.includes('.') ? value : `${value || '0'}.`;
  if (value === '0') return key;
  return value + key;
}

export function Estimate({ view, send, busy, draftKey }: ScreenProps) {
  const shown = missionShown(view);
  const [value, setValue, clear] = useDraft(draftKey('number'));
  if (!shown) return null;
  const n = Number(value);
  const action =
    value !== '' && Number.isFinite(n)
      ? submitWith(view.legalActions, { kind: 'number', value: n })
      : null;
  return (
    <Frame
      dock={
        <Btn
          tone="go"
          disabled={busy || !action}
          onClick={() =>
            action &&
            void send(action).then((r) => {
              if (r.ok) clear();
            })
          }
        >
          {p.send}
        </Btn>
      }
    >
      <Title>{theme.missions.estimate.name}</Title>
      <Prompt>{shown.promptText}</Prompt>
      <div
        className="flex min-h-16 items-baseline justify-end gap-2 rounded-[18px] px-4 py-2"
        style={{ background: colors.consoleDeep, boxShadow: `inset 0 0 0 2px ${colors.panelEdge}` }}
        aria-live="polite"
        aria-label={p.estimateTitle}
      >
        <span
          className="text-4xl tabular-nums"
          style={{ color: colors.paper, fontFamily: displayFont }}
        >
          {value || '0'}
        </span>
        <span className="text-lg" style={{ color: colors.paperDim }}>
          {shown.unit}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={p.estimateTitle}>
        {PAD.map((key) => (
          <Btn
            key={key}
            onClick={() => setValue(padPress(value, key))}
            aria-label={key === 'back' ? p.backspace : key}
            className="min-h-[60px] text-2xl tabular-nums"
            style={{ fontFamily: displayFont }}
          >
            {key === 'back' ? '⌫' : key}
          </Btn>
        ))}
      </div>
      <Btn tone="quiet" onClick={() => setValue('')}>
        {p.clear}
      </Btn>
    </Frame>
  );
}

export function Remix({ view, send, busy }: ScreenProps) {
  const shown = missionShown(view);
  const submits = legalOf(view.legalActions, 'submit');
  if (!shown) return null;
  return (
    <Frame>
      <Title>{theme.missions.realOrRemix.name}</Title>
      <p className="text-base font-semibold tabular-nums" style={{ color: colors.mint }}>
        {p.statement(shown.step + 1, shown.steps)}
      </p>
      <Prompt>{shown.statements[0] ?? shown.promptText}</Prompt>
      <div className="grid flex-1 grid-cols-1 content-end gap-3">
        {submits.map((a) => {
          if (a.answer.kind !== 'choices') return null;
          const pick = a.answer.picks[0] ?? 0;
          return (
            <Btn
              key={pick}
              tone={pick === 0 ? 'go' : 'panel'}
              disabled={busy}
              onClick={() => void send(a)}
              className="min-h-24 text-3xl"
              style={{ fontFamily: displayFont }}
            >
              {shown.remixOptions[pick]}
            </Btn>
          );
        })}
      </div>
      <GusHint>{p.hints.realOrRemix}</GusHint>
    </Frame>
  );
}

export function Hunt({ view, send, busy }: ScreenProps) {
  const shown = missionShown(view);
  const submits = legalOf(view.legalActions, 'submit');
  if (!shown) return null;
  return (
    <Frame>
      <Title>{p.huntTitle}</Title>
      <Prompt>{shown.promptText}</Prompt>
      <Hint>{p.oneGuess}</Hint>
      <div className="grid grid-cols-2 gap-2">
        {submits.map((a) => {
          if (a.answer.kind !== 'choices') return null;
          const i = a.answer.picks[0] ?? 0;
          return (
            <Btn
              key={i}
              disabled={busy}
              onClick={() => void send(a)}
              className="min-h-24 py-3 text-lg leading-snug"
            >
              {shown.things[i]}
            </Btn>
          );
        })}
      </div>
    </Frame>
  );
}
