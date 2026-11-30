import { theme, type ContestantView, type TimecrewPlayerView } from '@partybox/timecrew/client';
import { memo } from 'react';
import { FixTokenMark } from '../board/art/Tokens';
import { PawnToken } from '../Pawn';
import { Countdown, playerName } from '../shared';
import { colors, pawnStyle } from '../tokens';
import { displayFont, textFont } from './ui';

const p = theme.phone;

/**
 * Your intern badge: the pawn large in its own color and glyph so you can find it on the TV, then
 * your money, tokens, items and place. In crew mode it also names the crew and who rolls.
 */
export const StatusStrip = memo(function StatusStrip({ view }: { view: TimecrewPlayerView }) {
  const you = view.you;
  if (!you) return null;
  const index = view.contestants.findIndex((c) => c.id === you.contestantId);
  const me = view.contestants[index];
  if (!me) return null;
  const crews = view.mode === 'crews';
  const myName = playerName(view, you.playerId);
  return (
    <header
      className="px-3 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)]"
      style={{ background: colors.consoleDeep, fontFamily: textFont }}
      aria-label={p.you}
    >
      <div className="flex items-center gap-3">
        <span className="shrink-0" data-testid="your-pawn">
          <PawnToken style={pawnStyle(index)} size={56} />
        </span>
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-xl font-extrabold leading-tight"
            style={{ color: colors.paper }}
          >
            {crews ? me.name : myName}
          </p>
          {crews ? (
            <CrewLine view={view} me={me} />
          ) : (
            <p className="text-sm" style={{ color: colors.paperDim }}>
              {p.rank(me.rank, view.contestants.length)}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums" style={{ color: colors.mint }}>
            {p.round(view.round, view.rounds)}
          </p>
          <p
            className="text-2xl tabular-nums"
            style={{ color: colors.paper, fontFamily: displayFont }}
          >
            <Countdown deadline={view.timer.deadline} />
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-base">
        <Stat label={theme.screens.chronons(me.chronons)}>
          <span style={{ color: colors.brass, fontFamily: displayFont }}>{me.chronons}</span>
          <span className="text-sm" style={{ color: colors.paperDim }}>
            {p.chronons}
          </span>
        </Stat>
        <Stat label={theme.screens.tokens(me.tokens)}>
          <svg width={18} height={18} viewBox="0 0 100 100" aria-hidden="true">
            <FixTokenMark />
          </svg>
          <span style={{ color: colors.paper, fontFamily: displayFont }}>{me.tokens}</span>
        </Stat>
        {crews && (
          <Stat label={p.rank(me.rank, view.contestants.length)}>
            <span style={{ color: colors.paperDim }}>
              {p.rank(me.rank, view.contestants.length)}
            </span>
          </Stat>
        )}
        {view.items.map((item, i) => (
          <Chip key={`${item}${i}`} color={colors.mint}>
            {theme.items[item].name}
          </Chip>
        ))}
        {me.frozen && <Chip color="#8fd3ff">{p.frozen}</Chip>}
        {me.doubleDown && <Chip color={colors.brass}>{p.doubleDown}</Chip>}
        {me.catchUp && <Chip color={colors.gain}>{p.catchUp}</Chip>}
      </div>
    </header>
  );
});

function CrewLine({ view, me }: { view: TimecrewPlayerView; me: ContestantView }) {
  const you = view.you!;
  const members = me.memberIds.map((id) => (id === you.playerId ? p.you : playerName(view, id)));
  return (
    <>
      <p className="truncate text-sm" style={{ color: colors.paperDim }}>
        {p.crew}: {members.join(', ')}
      </p>
      <p className="truncate text-sm font-semibold" style={{ color: colors.mint }}>
        {you.isRoller ? p.youRollThisRound : p.rollsThisRound(playerName(view, me.rollerId))}
      </p>
    </>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 tabular-nums"
      style={{ background: colors.panel }}
      aria-label={label}
    >
      {children}
    </span>
  );
}

function Chip({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span
      className="inline-flex min-h-8 items-center rounded-full px-3 text-sm font-semibold"
      style={{ boxShadow: `inset 0 0 0 2px ${color}`, color }}
    >
      {children}
    </span>
  );
}
