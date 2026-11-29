import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import type { ReactNode } from 'react';
import type { HostScreenProps } from '../registry';
import {
  contestantName,
  Countdown,
  paradoxLine,
  shownMission,
  solutionText,
  spaceName,
  type ShownMission,
} from './shared';

const s = theme.screens;

/** Plain TV screen: the public view as text, with tap-to-hide on answers. */
export function TimecrewDebugHost({ game, endGame, hideAnswer }: HostScreenProps) {
  const view = game as TimecrewHostView;
  const mission = shownMission(view);
  const paradox = paradoxLine(view);
  const name = (id: string) => contestantName(view, id);
  const missionId = view.mission?.id ?? (view.duel ? 'showdown' : null);
  const missionInfo = theme.missions[missionId as keyof typeof theme.missions];

  return (
    <div className="flex w-full max-w-6xl flex-col gap-4 text-2xl">
      <h1 className="text-4xl font-bold">
        {theme.title} · {theme.phases[view.phase]} · {s.round(view.round, view.rounds)}{' '}
        <Countdown deadline={view.timer.deadline} />
      </h1>
      {view.adultsOnly && (
        <p className="self-start rounded-full bg-pb-danger px-4 font-bold text-white">
          {theme.adultBadge}
        </p>
      )}
      <p className="text-pb-lavender">
        {theme.herald}: {view.herald}
      </p>
      {paradox && <p className="text-3xl font-bold">{paradox}</p>}
      <p>
        {s.anomaly}: {spaceName(view.anomaly.spaceId)} ({theme.eras[view.anomaly.era].anomaly}) ·{' '}
        {s.price}: {view.tokenPrice}
      </p>

      {view.winners && (
        <p className="text-5xl font-extrabold">{s.winners(view.winners.map(name).join(', '))}</p>
      )}
      {view.audit && (
        <Section title={theme.phases.audit}>
          <ul>
            {view.audit.awards.map((a) => (
              <li key={a.id}>
                {theme.awards[a.id].name}: {a.winnerIds.map(name).join(', ')}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {mission && missionInfo && (
        <Section title={`${missionInfo.name}: ${missionInfo.hint}`}>
          {view.duel && (
            <p>
              {name(view.duel.challengerId)} vs {name(view.duel.targetId)}
            </p>
          )}
          <p className="text-3xl font-bold">{mission.promptText}</p>
          <Mission view={view} mission={mission} hideAnswer={hideAnswer} />
        </Section>
      )}

      {view.duelWriting && (
        <Section title={theme.phases.duelWrite}>
          <ul>
            {view.duelWriting.map((d) => (
              <li key={d.index}>
                {name(d.challengerId)} vs {name(d.targetId)}: {d.promptText} (
                {s.written(d.written.length)})
              </li>
            ))}
          </ul>
        </Section>
      )}

      {view.payouts && view.phase !== 'mission' && (
        <Section title={s.payouts}>
          <p className="text-xl">
            {view.payouts.payouts
              .map((p) => `${name(p.contestantId)} ${s.paidPlace(p.rank)} +${p.amount}`)
              .join(' · ')}
          </p>
        </Section>
      )}

      <Section title={s.standings}>
        <ul className="grid grid-cols-1 gap-x-8 text-xl md:grid-cols-2">
          {view.contestants.map((c) => {
            const mover = view.movers.find((m) => m.contestantId === c.id);
            return (
              <li key={c.id}>
                <span className="font-bold">{c.name}</span> · {s.tokens(c.tokens)} ·{' '}
                {s.chronons(c.chronons)} · {spaceName(c.spaceId)} · {s.itemCount(c.itemCount)}
                {c.frozen && ` · ${s.frozen}`}
                {c.doubleDown && ` · ${s.doubleDown}`}
                {mover && ` · ${mover.roll ?? (mover.rolled ? s.rolled : s.rolling)}`}
              </li>
            );
          })}
        </ul>
      </Section>

      {endGame && view.phase !== 'over' && (
        <button
          type="button"
          onClick={endGame}
          className="min-h-12 self-start rounded-xl border border-pb-line px-4 text-lg"
        >
          {s.endGame}
        </button>
      )}
    </div>
  );
}

/** An answer on the TV; one tap hides it. */
function Hideable({
  id,
  text,
  note,
  hideAnswer,
}: {
  id: string;
  text: string;
  note?: string;
  hideAnswer: ((id: string) => void) | undefined;
}) {
  return (
    <li>
      <button
        type="button"
        aria-label={s.hide(text)}
        onClick={() => hideAnswer?.(id)}
        className="min-h-14 w-full rounded-xl bg-pb-dusk px-4 py-2 text-left"
      >
        {text}
        {note && <span className="ml-3 text-lg text-pb-lavender">{note}</span>}
      </button>
    </li>
  );
}

function Mission({
  view,
  mission,
  hideAnswer,
}: {
  view: TimecrewHostView;
  mission: ShownMission;
  hideAnswer: ((id: string) => void) | undefined;
}) {
  const name = (id: string) => contestantName(view, id);
  const { puzzle } = mission;
  return (
    <>
      {mission.submitted && <p>{s.written(mission.submitted.length)}</p>}
      {mission.picked && <p>{s.written(mission.picked.length)}</p>}
      {mission.done && <p>{s.voted(mission.done.length)}</p>}
      {mission.answered && <p>{s.written(mission.answered.length)}</p>}
      {puzzle?.statements?.map((t) => (
        <p key={t}>{t}</p>
      ))}
      {puzzle?.tiles && <p>{puzzle.tiles.map((t) => t.label).join(' · ')}</p>}
      {puzzle?.things && <p>{puzzle.things.join(' · ')}</p>}
      {puzzle?.unit && <p>{puzzle.unit}</p>}

      {(mission.groups || mission.options) && (
        <p className="text-lg text-pb-lavender">{s.tapToHide}</p>
      )}
      {mission.groups?.map((g) => (
        <ul key={g.id} className="flex flex-col gap-2 border-l-4 border-pb-line pl-3">
          {g.answers.map((a) => (
            <Hideable
              key={a.id}
              id={a.id}
              text={a.text}
              note={
                a.entrantId === undefined
                  ? undefined
                  : `${name(a.entrantId)} · ${s.votes(a.votes ?? 0)}`
              }
              hideAnswer={hideAnswer}
            />
          ))}
        </ul>
      ))}
      {mission.options && (
        <ul className="flex flex-col gap-2">
          {mission.options.map((o) => (
            <Hideable
              key={o.id}
              id={o.id}
              text={o.text}
              note={[o.truth ? s.truth : '', ...(o.entrantIds ?? []).map(name)]
                .filter(Boolean)
                .join(' · ')}
              hideAnswer={hideAnswer}
            />
          ))}
        </ul>
      )}
      {mission.solution && <p className="font-bold">{solutionText(mission)}</p>}
      {mission.results && (
        <p className="text-xl">
          {mission.results.map((r) => `${name(r.entrantId)} ${r.points}`).join(' · ')}
        </p>
      )}
      {mission.truth && <p className="font-bold">{mission.truth}</p>}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg uppercase text-pb-lavender">{title}</h2>
      {children}
    </section>
  );
}
