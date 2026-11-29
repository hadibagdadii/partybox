import { z } from 'zod';
import { MODES, TONES } from './ids.js';
import { theme } from './theme.js';

const id = z.string().min(1).max(64);

/**
 * Host options. Missing fields take their defaults. `adultsConfirmed` only lasts while the tone is
 * spicy, so turning it on again asks again.
 */
export const optionsSchema = z
  .object({
    rounds: z.union([z.literal(8), z.literal(12), z.literal(15)]).default(12),
    mode: z.enum(MODES).default('solo'),
    tone: z.enum(TONES).default('family'),
    adultsConfirmed: z.boolean().default(false),
    /** The host's reshuffled crews, as groups of player ids. Dealt at random when absent. */
    crews: z.array(z.array(id).max(4)).max(10).optional(),
    /** Prompt ids already played in this room. */
    usedPromptIds: z.array(id).max(5000).default([]),
  })
  .superRefine((o, ctx) => {
    if (o.tone === 'spicy' && !o.adultsConfirmed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['adultsConfirmed'],
        message: theme.errors.adultsOnly,
      });
    }
  })
  .transform((o) => (o.tone === 'spicy' ? o : { ...o, adultsConfirmed: false }));

export type TimecrewOptions = z.output<typeof optionsSchema>;

export const defaultOptions: TimecrewOptions = optionsSchema.parse({});
