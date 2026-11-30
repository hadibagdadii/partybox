import { CREW_MIN_PLAYERS, theme } from '@partybox/timecrew/client';
import { useHeraldState } from '../../lib/herald';
import type { LobbyExtrasProps } from '../registry';
import { enableGus } from './tv/herald';

/** On the generic TV lobby: the 18+ badge, and in crew mode who is with whom. */
export function TimecrewLobbyExtras({ room, reshuffle }: LobbyExtrasProps) {
  const options = room.options as { mode?: string; tone?: string; crews?: string[][] } | null;
  const name = (id: string) => room.players.find((p) => p.id === id)?.name ?? '';
  const crewMode = options?.mode === 'crews';

  const { enabled } = useHeraldState();
  return (
    <div className="flex flex-col items-center gap-4">
      {!enabled && (
        <button
          type="button"
          onClick={enableGus}
          className="min-h-14 rounded-2xl bg-pb-paper px-8 py-3 text-3xl font-semibold text-pb-ink transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          {theme.tv.enable}
        </button>
      )}
      {options?.tone === 'spicy' && (
        <p className="rounded-full bg-pb-danger px-6 py-2 text-3xl font-extrabold text-white">
          {theme.adultBadge}
        </p>
      )}
      {crewMode && room.players.length < CREW_MIN_PLAYERS && (
        <p className="text-2xl text-pb-lavender">{theme.lobby.playsSolo}</p>
      )}
      {crewMode && options?.crews && (
        <section aria-label={theme.lobby.crews} className="flex flex-col items-center gap-3">
          <ol className="flex max-w-6xl flex-wrap justify-center gap-3">
            {options.crews.map((crew) => (
              <li key={crew.join()} className="rounded-2xl bg-pb-dusk px-5 py-3 text-2xl">
                {crew.map(name).join(' · ')}
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={reshuffle}
            className="min-h-14 rounded-2xl bg-pb-paper px-6 text-2xl font-bold text-pb-ink"
          >
            {theme.lobby.reshuffle}
          </button>
        </section>
      )}
    </div>
  );
}
