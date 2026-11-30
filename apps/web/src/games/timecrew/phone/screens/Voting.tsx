import { theme } from '@partybox/timecrew/client';
import { useState } from 'react';
import { Gus } from '../../Gus';
import { colors } from '../../tokens';
import { Frame } from '../Frame';
import { legalOf, voteWith } from '../intents';
import { ballotGroups, missionMine, missionShown, type BallotGroup } from '../mission-view';
import type { ScreenProps } from '../types';
import { Btn, displayFont, Hint, Prompt, Tag, Title } from '../ui';

const p = theme.phone;

/** Toggles `id` in its group; a full group refuses more, a single vote is replaced. */
export function toggleVote(selected: string[], group: BallotGroup, id: string): string[] {
  if (!group.choices.includes(id)) return selected;
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  const inGroup = selected.filter((x) => group.choices.includes(x));
  if (group.max === 1) return [...selected.filter((x) => !inGroup.includes(x)), id];
  return inGroup.length >= group.max ? selected : [...selected, id];
}

const Star = ({ on }: { on: boolean }) => (
  <svg width={30} height={30} viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
      fill={on ? colors.brass : 'none'}
      stroke={on ? colors.brass : colors.paperDim}
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </svg>
);

/** Head-to-head and gallery ballots. Your own answers show, marked, and cannot be picked. */
export function Vote({ view, send, busy }: ScreenProps) {
  const shown = missionShown(view);
  const mine = missionMine(view);
  const groups = shown ? ballotGroups(shown, mine) : [];
  // Your ballot so far, for this stage only: head-to-head votes stay with their own stage.
  const [selected, setSelected] = useState<string[]>(() =>
    mine.votes.filter((id) => groups.some((g) => g.choices.includes(id))),
  );
  if (!shown || legalOf(view.legalActions, 'vote').length === 0) return null;
  const ownLabel = view.mode === 'crews' ? p.yourCrews : p.yours;
  const gallery = groups.some((g) => g.kind === 'grid');
  const starsLeft = groups
    .filter((g) => g.kind === 'grid')
    .reduce((n, g) => n + g.max - selected.filter((id) => g.choices.includes(id)).length, 0);

  const pick = (group: BallotGroup, id: string) => {
    const next = toggleVote(selected, group, id);
    if (next === selected) return;
    setSelected(next);
    // Saved as you go, so a refresh keeps the ballot; Done finishes it.
    const save = voteWith(view.legalActions, next, false);
    if (save) void send(save, true);
  };
  const finish = voteWith(view.legalActions, selected, true);

  return (
    <Frame
      dock={
        <Btn tone="go" disabled={busy || !finish} onClick={() => finish && void send(finish)}>
          {selected.length === 0 ? p.skipVote : p.finishVoting}
        </Btn>
      }
    >
      <Title>{gallery ? p.galleryTitle : p.voteTitle}</Title>
      <Prompt>{shown.promptText}</Prompt>
      {gallery && (
        <p
          className="text-xl tabular-nums"
          style={{ color: colors.brass, fontFamily: displayFont }}
          aria-live="polite"
        >
          {p.starsLeft(starsLeft)}
        </p>
      )}
      {groups.map((g) => (
        <section key={g.id} className="flex flex-col gap-2">
          {g.answers.map((a, i) => {
            const own = mine.ownIds.includes(a.id);
            const votable = g.choices.includes(a.id) && !own;
            const on = selected.includes(a.id);
            return (
              <div key={a.id} className="flex flex-col gap-2">
                {g.kind === 'matchup' && i > 0 && (
                  <p
                    className="text-center text-lg"
                    style={{ color: colors.signal, fontFamily: displayFont }}
                  >
                    {p.vs}
                  </p>
                )}
                {votable ? (
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={
                      g.kind === 'grid'
                        ? on
                          ? p.starOff(a.text)
                          : p.starOn(a.text)
                        : p.voteFor(a.text)
                    }
                    disabled={busy}
                    onClick={() => pick(g, a.id)}
                    className="flex min-h-16 items-center gap-3 rounded-[18px] px-4 py-3 text-left text-xl font-semibold leading-snug transition-[transform,background-color] duration-150 ease-out [-webkit-tap-highlight-color:transparent] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline focus-visible:outline-[3px]"
                    style={{
                      background: on ? colors.paper : colors.panel,
                      color: on ? colors.ink : colors.paper,
                      boxShadow: `inset 0 0 0 2px ${on ? colors.brass : colors.panelEdge}`,
                      outlineColor: colors.glow,
                    }}
                  >
                    <span className="min-w-0 flex-1 [text-wrap:pretty]">{a.text}</span>
                    {g.kind === 'grid' && <Star on={on} />}
                  </button>
                ) : (
                  <div
                    className="flex min-h-16 items-center gap-3 rounded-[18px] px-4 py-3 text-xl leading-snug"
                    style={{
                      color: colors.paperDim,
                      boxShadow: `inset 0 0 0 2px ${colors.panelEdge}`,
                    }}
                    aria-disabled="true"
                  >
                    <span className="min-w-0 flex-1 [text-wrap:pretty]">{a.text}</span>
                    {own && <Tag>{ownLabel}</Tag>}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </Frame>
  );
}

/** Fake History: one tap picks the truth. Your own lie shows, marked, and cannot be picked. */
export function FakePick({ view, send, busy }: ScreenProps) {
  const shown = missionShown(view);
  const mine = missionMine(view);
  const votes = legalOf(view.legalActions, 'vote');
  const skip = votes.find((a) => a.answerIds.length === 0);
  if (!shown) return null;
  const ownLabel = view.mode === 'crews' ? p.yourCrews : p.yours;
  return (
    <Frame
      dock={
        skip && (
          <Btn tone="quiet" disabled={busy} onClick={() => void send(skip)}>
            {p.skipVote}
          </Btn>
        )
      }
    >
      <Title>{p.pickTruthTitle}</Title>
      <Prompt>{shown.promptText}</Prompt>
      <ul className="flex flex-col gap-2">
        {shown.options.map((o) => {
          const action = votes.find((a) => a.answerIds.length === 1 && a.answerIds[0] === o.id);
          const own = mine.ownIds.includes(o.id);
          return (
            <li key={o.id}>
              {action && !own ? (
                <Btn
                  disabled={busy}
                  onClick={() => void send(action)}
                  className="w-full py-3 text-left text-xl font-semibold"
                >
                  {o.text}
                </Btn>
              ) : (
                <div
                  className="flex min-h-14 items-center gap-3 rounded-[18px] px-5 py-3 text-xl"
                  style={{
                    color: colors.paperDim,
                    boxShadow: `inset 0 0 0 2px ${colors.panelEdge}`,
                  }}
                  aria-disabled="true"
                >
                  <span className="min-w-0 flex-1">{o.text}</span>
                  {own && <Tag>{ownLabel}</Tag>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Frame>
  );
}

/**
 * For everyone with nothing to vote on: authors, voters who are done, anyone left out. It is the
 * same screen for all of them, with nothing that depends on who you are, so it says nothing about
 * who wrote what.
 */
export function VotesInProgress() {
  return (
    <Frame>
      <div
        data-testid="votes-in-progress"
        className="flex flex-1 flex-col items-center justify-center gap-5 text-center"
      >
        <Gus mood="bored" size={120} />
        <Title>{p.votesInProgress}</Title>
        <Hint>{p.votesInProgressHint}</Hint>
      </div>
    </Frame>
  );
}
