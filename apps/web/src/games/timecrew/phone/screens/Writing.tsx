import { ANSWER_MAX, theme } from '@partybox/timecrew/client';
import { useId } from 'react';
import { Gus } from '../../Gus';
import { colors } from '../../tokens';
import { Frame } from '../Frame';
import { legalOf, submitWith } from '../intents';
import { missionMine, missionShown } from '../mission-view';
import type { ScreenProps } from '../types';
import { useDraft } from '../useDraft';
import { Btn, Hint, Prompt, Tag, textFont, Title } from '../ui';

const p = theme.phone;

/** GUS, small, with a line of advice. */
export function GusHint({ children }: { children: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0">
        <Gus mood="smug" size={52} />
      </span>
      <p
        className="text-base italic leading-snug [text-wrap:pretty]"
        style={{ color: colors.mint }}
      >
        {children}
      </p>
    </div>
  );
}

export function Write({ view, send, busy, draftKey }: ScreenProps) {
  const shown = missionShown(view);
  const [text, setText, clear] = useDraft(draftKey('text'));
  const id = useId();
  if (!shown) return null;
  const left = ANSWER_MAX - text.length;
  const action = submitWith(view.legalActions, { kind: 'text', text });
  const submit = () => {
    if (!action) return;
    void send(action).then((r) => {
      if (r.ok) clear();
    });
  };
  return (
    <Frame
      dock={
        <Btn tone="go" disabled={busy || !action} onClick={submit}>
          {busy ? p.sending : p.send}
        </Btn>
      }
    >
      <Title>{shown.id === 'fakeHistory' ? p.writeLie : theme.missions[shown.id].name}</Title>
      <Prompt>{shown.promptText}</Prompt>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={id}
          className="flex items-baseline justify-between text-base font-semibold"
          style={{ color: colors.paperDim }}
        >
          <span>{p.write}</span>
          <span
            className="tabular-nums"
            aria-live="polite"
            style={{ color: left < 10 ? colors.signal : colors.paperDim }}
          >
            {p.charsLeft(left)}
          </span>
        </label>
        <textarea
          id={id}
          value={text}
          maxLength={ANSWER_MAX}
          rows={4}
          enterKeyHint="send"
          placeholder={p.writePlaceholder}
          onChange={(e) => setText(e.target.value.slice(0, ANSWER_MAX))}
          onFocus={(e) => {
            const el = e.currentTarget;
            // After the keyboard opens, the viewport is shorter; keep the box in view.
            setTimeout(() => el.scrollIntoView({ block: 'center' }), 300);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="w-full resize-none rounded-[18px] px-4 py-3 text-xl leading-snug outline-none focus-visible:outline focus-visible:outline-[3px]"
          style={{
            background: colors.consoleDeep,
            color: colors.paper,
            boxShadow: `inset 0 0 0 2px ${colors.panelEdge}`,
            outlineColor: colors.glow,
            fontFamily: textFont,
          }}
        />
      </div>
      <GusHint>{p.hints[shown.id]}</GusHint>
    </Frame>
  );
}

export function CrewPick({ view, send, busy }: ScreenProps) {
  const shown = missionShown(view);
  const mine = missionMine(view);
  const picks = legalOf(view.legalActions, 'crewPick');
  return (
    <Frame>
      <Title>{p.crewPickTitle}</Title>
      <Hint>{p.crewPickHint}</Hint>
      {shown && <Prompt>{shown.promptText}</Prompt>}
      <ul className="flex flex-col gap-2">
        {picks.map((a) => {
          const c = mine.candidates.find((x) => x.id === a.answerId);
          if (!c) return null;
          return (
            <li key={a.answerId}>
              <Btn
                disabled={busy}
                onClick={() => void send(a)}
                className="flex w-full items-start gap-2 py-3 text-left"
              >
                <span className="min-w-0 flex-1 text-xl font-semibold [text-wrap:pretty]">
                  {c.text}
                </span>
                {c.mine && <Tag>{p.yours}</Tag>}
              </Btn>
            </li>
          );
        })}
      </ul>
    </Frame>
  );
}
