import {
  ANSWER_MAX,
  theme,
  type ClientAction,
  type TimecrewPlayerView,
} from '@partybox/timecrew/client';
import { useState, type ReactNode } from 'react';
import { pbButton, pbInput } from '../../platform/ui';
import type { PlayerScreenProps } from '../registry';
import {
  contestantName,
  Countdown,
  paradoxLine,
  playerName,
  shownMission,
  spaceName,
  type ShownMission,
} from './shared';

const s = theme.screens;

type Of<T extends ClientAction['type']> = Extract<ClientAction, { type: T }>;
type Send = (action: ClientAction) => void;

interface Private {
  answer?: string | null;
  candidates?: { id: string; text: string; mine: boolean }[];
  choices?: (string | { groupId: string; answerIds: string[]; max: number })[];
  done?: boolean;
}

/** Plain phone screen: what this player may know, and a control for everything they can do. */
export function TimecrewDebugPlayer({ game, act }: PlayerScreenProps) {
  const view = game as TimecrewPlayerView;
  if (!view.you) return <p className="text-center text-xl">{s.notSeated}</p>;
  const me = view.contestants.find((c) => c.id === view.you!.contestantId)!;
  const send: Send = (action) => void act(action);
  const of = <T extends ClientAction['type']>(type: T) =>
    view.legalActions.filter((a): a is Of<T> => a.type === type);
  const name = (id: string) => contestantName(view, id);
  // Inputs start fresh whenever the stage, the brain question, or the duel changes.
  const step = `${view.round}:${view.timer.seq}:${shownMission(view)?.stage}:${view.duelTurn}`;
  const boardPhase = ['roll', 'boost', 'forks', 'choices', 'repair'].includes(view.phase);

  return (
    <div className="flex flex-col gap-4 text-lg">
      <Section title={s.round(view.round, view.rounds)}>
        <p className="text-2xl font-bold">
          {theme.phases[view.phase]} <Countdown deadline={view.timer.deadline} />
        </p>
        <p className="text-pb-lavender">{view.herald}</p>
        {paradoxLine(view) && <p className="font-bold">{paradoxLine(view)}</p>}
      </Section>
      <Section title={`${s.you}: ${me.name}`}>
        <p>
          {s.tokens(me.tokens)} · {s.chronons(me.chronons)} · {spaceName(me.spaceId)}
        </p>
        <p>
          {s.items}: {view.items.map((i) => theme.items[i].name).join(', ') || s.none}
        </p>
        <p>
          {s.anomaly}: {spaceName(view.anomaly.spaceId)} · {s.price}: {view.tokenPrice}
        </p>
        {view.roll?.value != null && (
          <p className="text-2xl font-bold">
            {s.rolled} {view.roll.value}
          </p>
        )}
        {boardPhase && !view.you.isRoller && (
          <p className="text-pb-lavender">{s.crewmateCalls(playerName(view, me.rollerId))}</p>
        )}
      </Section>

      {view.winners && (
        <p className="text-center text-2xl font-extrabold">
          {s.winners(view.winners.map(name).join(', '))}
        </p>
      )}

      {of('roll').map((a) => (
        <Button key={a.type} onClick={() => send(a)}>
          {s.roll}
        </Button>
      ))}
      {of('useBoost').map((a) => (
        <Button key={a.item} onClick={() => send(a)}>
          {s.use} {theme.items[a.item].name}
        </Button>
      ))}
      {of('chooseFork').map((a) => (
        <Button key={a.spaceId} onClick={() => send(a)}>
          {s.path} {spaceName(a.spaceId)}
        </Button>
      ))}
      {of('buy').map((a) => (
        <Button key={a.item} onClick={() => send(a)}>
          {s.buy} {theme.items[a.item].name}
        </Button>
      ))}
      {of('challenge').map((a) => (
        <Button key={a.targetId} onClick={() => send(a)}>
          {s.challenge} {name(a.targetId)}
        </Button>
      ))}
      {of('useItem').map((a) => (
        <Button key={`${a.item}:${a.targetId}:${a.era}`} onClick={() => send(a)}>
          {s.use} {theme.items[a.item].name}
          {a.targetId && ` → ${name(a.targetId)}`}
          {a.era && ` → ${theme.eras[a.era].name}`}
        </Button>
      ))}
      {of('pass').map((a) => (
        <Button key={a.type} tone="quiet" onClick={() => send(a)}>
          {s.pass}
        </Button>
      ))}

      <MissionControls key={step} view={view} send={send} />

      {view.legalActions.length === 0 && !view.winners && (
        <p className="text-center text-pb-lavender">{s.waiting}</p>
      )}
    </div>
  );
}

function MissionControls({ view, send }: { view: TimecrewPlayerView; send: Send }) {
  const mission = shownMission(view);
  const mine = (view.missionPrivate ?? {}) as Private;
  const writingDuel = view.duelTurn === null ? undefined : view.duelWriting?.[view.duelTurn];
  const prompt = writingDuel?.promptText ?? mission?.promptText;
  if (!prompt) return null;
  const submit = view.legalActions.find((a): a is Of<'submit'> => a.type === 'submit');
  const voting = view.legalActions.some((a) => a.type === 'vote');
  const picking = view.legalActions.some((a) => a.type === 'crewPick');
  const statements = mission?.puzzle?.statements;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-2xl font-bold">{prompt}</p>
      {statements?.map((t) => (
        <p key={t} className="text-xl">
          {t}
        </p>
      ))}
      {mine.answer != null && <p className="text-pb-lavender">{s.sent(mine.answer)}</p>}
      {submit && <Answer view={view} mission={mission} submit={submit} send={send} />}
      {picking && (
        <>
          <p>{s.pickYours}</p>
          {mine.candidates?.map((c) => (
            <Button
              key={c.id}
              tone="secondary"
              onClick={() => send({ type: 'crewPick', answerId: c.id })}
            >
              {c.text}
            </Button>
          ))}
        </>
      )}
      {voting && mission && <Ballot mission={mission} mine={mine} send={send} />}
    </div>
  );
}

/** The input that fits the kind of answer the mission takes. */
function Answer({
  view,
  mission,
  submit,
  send,
}: {
  view: TimecrewPlayerView;
  mission: ShownMission | null;
  submit: Of<'submit'>;
  send: Send;
}) {
  const [draft, setDraft] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const answer = (value: Of<'submit'>['answer']) => send({ ...submit, answer: value });
  const kind = submit.answer.kind;
  const puzzle = mission?.puzzle;

  if (kind === 'order') {
    const tiles = puzzle?.tiles ?? [];
    const label = (id: string) => tiles.find((t) => t.id === id)?.label ?? id;
    return (
      <>
        <p>{s.tapInOrder}</p>
        <ol className="list-inside list-decimal">
          {order.map((id) => (
            <li key={id}>{label(id)}</li>
          ))}
        </ol>
        {tiles
          .filter((t) => !order.includes(t.id))
          .map((t) => (
            <Button key={t.id} tone="secondary" onClick={() => setOrder([...order, t.id])}>
              {t.label}
            </Button>
          ))}
        <Button
          disabled={order.length < tiles.length}
          onClick={() => answer({ kind: 'order', ids: order })}
        >
          {s.send}
        </Button>
        <Button tone="quiet" onClick={() => setOrder([])}>
          {s.startOver}
        </Button>
      </>
    );
  }

  if (kind === 'choices') {
    // Real or Remix offers its two labels; Anachronism Hunt offers the things in the scene.
    const labels = puzzle?.options ?? puzzle?.things ?? [];
    return (
      <>
        {labels.map((text, i) => (
          <Button
            key={text}
            tone="secondary"
            onClick={() => answer({ kind: 'choices', picks: [i] })}
          >
            {text}
          </Button>
        ))}
      </>
    );
  }

  const number = kind === 'number';
  const ready = !number || (draft.trim() !== '' && Number.isFinite(Number(draft)));
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        answer(number ? { kind: 'number', value: Number(draft) } : { kind: 'text', text: draft });
        setDraft('');
      }}
    >
      <label className="flex flex-col gap-1">
        <span>{number ? `${s.yourGuess} (${puzzle?.unit ?? ''})` : s.yourAnswer}</span>
        <input
          key={view.duelTurn}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          inputMode={number ? 'decimal' : 'text'}
          maxLength={ANSWER_MAX}
          autoComplete="off"
          className={`${pbInput} min-h-14 bg-pb-dusk text-xl`}
        />
      </label>
      <button type="submit" disabled={!ready} className={`${pbButton('primary')} min-h-14`}>
        {s.send}
      </button>
    </form>
  );
}

function Ballot({ mission, mine, send }: { mission: ShownMission; mine: Private; send: Send }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const groups = (mine.choices ?? []).map((c) =>
    typeof c === 'string' ? { groupId: 'truth', answerIds: [c], max: 1 } : c,
  );
  const fake = mission.options !== undefined;
  // Fake History arrives as one id per entry; it is a single list with one pick.
  const ballots = fake
    ? [{ groupId: 'truth', answerIds: groups.flatMap((g) => g.answerIds), max: 1 }]
    : groups;
  const offered = ballots.flatMap((g) => g.answerIds);

  // Nothing to choose: the server finishes this ballot, so the phone offers no button that would.
  if (offered.length === 0) return <p className="text-pb-lavender">{s.nothingToVote}</p>;

  const texts = new Map(
    [...(mission.groups?.flatMap((g) => g.answers) ?? []), ...(mission.options ?? [])].map(
      (a) => [a.id, a.text] as const,
    ),
  );
  const toggle = (group: (typeof ballots)[number], id: string) => {
    if (chosen.includes(id)) return setChosen(chosen.filter((c) => c !== id));
    const others = chosen.filter((c) => !group.answerIds.includes(c));
    const inGroup = chosen.filter((c) => group.answerIds.includes(c));
    // A full group swaps its oldest vote for the new one.
    setChosen([...others, ...[...inGroup, id].slice(-group.max)]);
  };

  return (
    <>
      <p>{fake ? s.pickTruth : s.vote}</p>
      {ballots.map((group) => (
        <div key={group.groupId} className="flex flex-col gap-2 border-l-4 border-pb-line pl-3">
          {group.answerIds.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={chosen.includes(id)}
              onClick={() => toggle(group, id)}
              className={`min-h-14 rounded-[14px] px-4 py-2 text-left text-xl ${
                chosen.includes(id) ? 'bg-pb-punch font-bold text-pb-ink' : 'bg-pb-dusk'
              }`}
            >
              {texts.get(id)}
            </button>
          ))}
        </div>
      ))}
      <Button
        onClick={() =>
          send({
            type: 'vote',
            answerIds: chosen.filter((id) => offered.includes(id)),
            final: true,
          })
        }
      >
        {s.finishVoting}
      </Button>
    </>
  );
}

function Button({
  onClick,
  children,
  disabled = false,
  tone = 'primary',
}: {
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'quiet';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${pbButton(tone)} min-h-14`}
    >
      {children}
    </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-sm uppercase text-pb-lavender">{title}</h2>
      {children}
    </section>
  );
}
