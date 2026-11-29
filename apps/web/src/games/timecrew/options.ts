import { ROUND_CHOICES, theme, TONES, MODES } from '@partybox/timecrew/client';
import type { OptionField } from '../options';

/** Turning spicy on asks the host first; the server refuses it without the confirmation. */
const adults = {
  message: theme.adultConfirm,
  yes: theme.lobby.confirmYes,
  no: theme.lobby.confirmNo,
  patch: { tone: 'spicy', adultsConfirmed: true },
};

/** Time Repair Crew's host options for the TV lobby, in the order they are shown. */
export const timecrewOptionFields: OptionField[] = [
  {
    key: 'rounds',
    kind: 'choice',
    ...theme.options.rounds,
    choices: ROUND_CHOICES.map((rounds) => ({ value: rounds, label: String(rounds) })),
  },
  {
    key: 'mode',
    kind: 'choice',
    ...theme.options.mode,
    choices: MODES.map((mode) => ({ value: mode, label: theme.modes[mode].name })),
  },
  {
    key: 'tone',
    kind: 'choice',
    ...theme.options.tone,
    choices: TONES.map((tone) => ({
      value: tone,
      label: theme.tones[tone].name,
      ...(tone === 'spicy' ? { confirm: adults } : {}),
    })),
  },
];
