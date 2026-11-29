import type { TimecrewHostView } from '@partybox/timecrew/client';
import { theme } from '@partybox/timecrew/client';
import { useEffect, useState } from 'react';
import { getSocket } from '../../lib/socket';

/**
 * Seconds left on the game's timer. Deadlines are in server time, so the ping reply corrects for
 * a TV or phone whose clock is off.
 */
export function useSecondsLeft(deadline: number | null): number | null {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const sent = Date.now();
    getSocket().emit('ping', (reply) => setOffset(reply.at - (sent + Date.now()) / 2));
  }, []);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [deadline]);
  if (deadline === null) return null;
  return Math.max(0, Math.ceil((deadline - now - offset) / 1000));
}

export function Countdown({ deadline }: { deadline: number | null }) {
  const left = useSecondsLeft(deadline);
  if (left === null) return null;
  return (
    <span role="timer" className="font-bold tabular-nums">
      {theme.screens.secondsLeft(left)}
    </span>
  );
}

/** This round's Paradox Event, named with what it does; null in rounds without one. */
export function paradoxLine(view: TimecrewHostView): string | null {
  const event = view.log.find((e) => e.type === 'paradox');
  if (!event || event.type !== 'paradox') return null;
  const { name, text } = theme.paradoxEvents[event.event];
  return `${name}: ${text}`;
}

export const playerName = (view: TimecrewHostView, id: string): string =>
  view.players.find((p) => p.id === id)?.name ?? id;

export const contestantName = (view: TimecrewHostView, id: string): string =>
  view.contestants.find((c) => c.id === id)?.name ?? id;

/** A space as `Ancient Egypt 3 (Chronon)` would be long; the era and spot are enough here. */
export function spaceName(spaceId: string): string {
  const [era, spot] = spaceId.split('-');
  const name = theme.eras[era as keyof typeof theme.eras]?.name ?? era;
  return `${name} ${spot}`;
}

export interface ShownAnswer {
  id: string;
  text: string;
  entrantId?: string;
  votes?: number;
}

/** The mission on screen, whichever mini game it is; each field is there only in some stages. */
export interface ShownMission {
  stage: string;
  promptText: string;
  submitted?: string[];
  picked?: string[];
  done?: string[];
  groups?: { id: string; kind: string; answers: ShownAnswer[] }[];
  options?: { id: string; text: string; truth?: boolean; entrantIds?: string[] }[];
  truth?: string;
  puzzle?: {
    unit?: string;
    tiles?: { id: string; label: string }[];
    statements?: string[];
    options?: string[];
    things?: string[];
  };
  answered?: string[];
  solution?: { value?: number; order?: string[]; picks?: number[]; intruder?: number };
  results?: { entrantId: string; points: number }[];
}

export const shownMission = (view: TimecrewHostView): ShownMission | null =>
  (view.mission?.view ?? view.duel?.view ?? null) as ShownMission | null;

export function solutionText(mission: ShownMission): string {
  const { solution, puzzle } = mission;
  if (!solution) return '';
  if (solution.value !== undefined) return `${solution.value} ${puzzle?.unit ?? ''}`;
  if (solution.order) {
    const label = (id: string) => puzzle?.tiles?.find((t) => t.id === id)?.label ?? id;
    return solution.order.map(label).join(' → ');
  }
  if (solution.picks) {
    return solution.picks.map((p) => theme.realOrRemix[p]).join(', ');
  }
  return puzzle?.things?.[solution.intruder ?? -1] ?? '';
}
