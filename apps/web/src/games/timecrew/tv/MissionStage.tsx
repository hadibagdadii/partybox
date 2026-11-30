/**
 * A mission or duel takes over the stage: the era's art dimmed behind it, the mission's name and
 * countdown on top, the screen for its stage in the middle, and GUS with who has acted (pawns,
 * never content) along the bottom.
 */
import { theme, type TimecrewHostView } from '@partybox/timecrew/client';
import { STAGE_H, STAGE_W } from '../../../components/Stage';
import { EraBackdrop } from '../board/art/EraBackdrop';
import { colors } from '../tokens';
import { BallotAnswers, RevealAnswers } from './screens/Answers';
import { BrainReveal } from './screens/Brain';
import { DUEL_AREA, DuelBanner, DuelResult, DuelWriting } from './screens/Duel';
import { FakePick, FakeReveal } from './screens/FakeHistory';
import { PromptStage } from './screens/Prompt';
import type { GusShown } from './herald';
import { HEADER } from './layout';
import { tvMission, type TvMissionInfo } from './mission-view';
import { at, CountdownDial, displayFont, GusStrip, PawnRow, textFont } from './parts';

/** Who has acted at this stage, and what they are doing: pawns only. */
function progress(
  view: TimecrewHostView,
  info: TvMissionInfo | null,
): { ids: string[]; label: string } {
  if (view.phase === 'duelWrite') {
    return { ids: (view.duelWriting ?? []).flatMap((d) => d.written), label: theme.tv.writing };
  }
  if (!info) return { ids: [], label: '' };
  const { shown } = info;
  switch (shown.kind) {
    case 'write':
      return { ids: shown.v.submitted, label: theme.tv.writing };
    case 'crewPick':
      return { ids: shown.v.picked, label: theme.tv.picking };
    case 'ballot':
      return {
        ids: shown.v.done,
        label: shown.v.stage === 'stars' ? theme.tv.starsLeft : theme.tv.voting,
      };
    case 'pick':
      return { ids: shown.v.done, label: theme.tv.pickTruth };
    case 'brainAnswer':
      return { ids: shown.v.answered, label: theme.tv.writing };
    default:
      return { ids: [], label: '' };
  }
}

function Body({
  view,
  info,
  room,
}: {
  view: TimecrewHostView;
  info: TvMissionInfo | null;
  room: string;
}) {
  if (view.phase === 'duelWrite') return <DuelWriting view={view} />;
  if (!info) return null;
  const { shown, missionId, duel } = info;
  const revealKey = `${room}:${view.round}:${missionId}:${duel?.index ?? 'm'}`;
  const hint = theme.missions[missionId].hint;
  const area = duel ? DUEL_AREA : undefined;
  const banner = duel ? <DuelBanner view={view} duel={duel} /> : null;
  switch (shown.kind) {
    case 'write':
    case 'crewPick':
      return <PromptStage promptText={shown.v.promptText} hint={hint} />;
    case 'brainAnswer':
      return (
        <PromptStage
          promptText={shown.v.promptText}
          hint={hint}
          puzzle={{ puzzle: shown.v.puzzle, step: shown.v.step, steps: shown.v.steps }}
        />
      );
    case 'ballot':
      return (
        <>
          {banner}
          <BallotAnswers view={view} mission={shown.v} area={area} />
        </>
      );
    case 'creativeReveal':
      return (
        <>
          {banner}
          <RevealAnswers view={view} mission={shown.v} revealKey={revealKey} area={area} />
          {duel && shown.v.stage === 'done' && <DuelResult view={view} />}
        </>
      );
    case 'pick':
      return <FakePick mission={shown.v} />;
    case 'fakeReveal':
      return <FakeReveal view={view} mission={shown.v} revealKey={revealKey} />;
    case 'brainReveal':
      return (
        <BrainReveal view={view} mission={shown.v} missionId={missionId} revealKey={revealKey} />
      );
  }
}

export function MissionStage({
  view,
  room,
  gus,
}: {
  view: TimecrewHostView;
  room: string;
  gus: GusShown;
}) {
  const info = tvMission(view);
  const era = view.anomaly.era;
  const missionId = info?.missionId ?? 'showdown';
  const stage = info?.shown.v.stage ?? (view.phase === 'duelWrite' ? 'write' : '');
  const { ids, label } = progress(view, info);
  // Who acts at this stage: those done plus those still waited on (duelists, or the voters).
  const actors = new Set([...ids, ...view.waitingOn]).size;
  const title =
    view.phase === 'duelWrite' ? theme.phases.duelWrite : theme.missions[missionId].name;
  return (
    <section
      data-testid="mission-stage"
      data-mission={missionId}
      data-stage={stage}
      data-round={view.round}
      data-phase={view.phase}
      className="absolute inset-0"
    >
      <svg className="absolute inset-0" width={STAGE_W} height={STAGE_H} aria-hidden="true">
        <EraBackdrop
          era={era}
          id="mission-era"
          box={{ x: 0, y: 0, w: STAGE_W, h: STAGE_H }}
          scene={{ x: 0, y: STAGE_H * 0.25, w: STAGE_W, h: STAGE_H * 0.75 }}
          name=""
          plate={{ x: -999, y: -999, size: 0 }}
        />
        <rect width={STAGE_W} height={STAGE_H} fill={colors.consoleDeep} opacity={0.62} />
      </svg>
      <header className="flex items-center gap-6" style={{ ...at(HEADER), paddingRight: 96 }}>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1
            className="truncate"
            style={{ fontFamily: displayFont, fontSize: 52, lineHeight: 1, color: colors.mint }}
          >
            {title}
          </h1>
          <p
            className="truncate"
            style={{ fontFamily: textFont, fontSize: 28, color: colors.paperDim }}
          >
            {theme.eras[era].name} · {theme.screens.round(view.round, view.rounds)}
          </p>
        </div>
        <span
          style={{
            fontFamily: textFont,
            fontSize: 28,
            color: colors.paperDim,
            letterSpacing: '0.15em',
          }}
        >
          {theme.tv.roomCode} {room}
        </span>
        <CountdownDial deadline={view.timer.deadline} durationMs={view.timer.durationMs} />
      </header>
      <Body view={view} info={info} room={room} />
      <GusStrip
        gus={gus}
        fallback={view.herald}
        right={
          label && (
            <div className="flex max-w-[860px] flex-col items-end gap-1">
              <span style={{ fontFamily: textFont, fontSize: 27, color: colors.paperDim }}>
                {label} · {theme.tv.submitted(new Set(ids).size, actors)}
              </span>
              <PawnRow view={view} ids={[...new Set(ids)]} size={36} label={label} />
            </div>
          )
        }
      />
    </section>
  );
}
