/**
 * The answer data each mission expects in `Prompt.answer`. Everything here is secret until the
 * reveal except what a mission chooses to show.
 */
import { z } from 'zod';
import { ERAS, MISSION_IDS, TONES, type MissionId } from '../ids.js';

const line = z.string().min(1).max(160);

/** The real fill for the blank in the prompt text. */
export const fakeHistoryAnswer = z.string().min(1).max(100);

/** Four things, earliest first. `when` is shown at the reveal. */
export const timelineAnswer = z.object({
  items: z.array(z.object({ label: line, when: line })).length(4),
});

/** `scale` is the distance at which a guess earns no points. */
export const estimateAnswer = z.object({
  value: z.number().finite(),
  scale: z.number().positive(),
  unit: line,
});

export const realOrRemixAnswer = z.object({
  statements: z.array(z.object({ text: line, real: z.boolean() })).length(5),
});

/** Things in the scene, and which one does not belong. */
export const anachronismAnswer = z
  .object({ things: z.array(line).min(4).max(6), intruder: z.number().int().min(0) })
  .refine((a) => a.intruder < a.things.length, { message: 'intruder must be one of the things' });

/** Longer than this does not read from across the room. */
export const PROMPT_TEXT_MAX = 140;

const idPrefixes: Record<MissionId, string> = {
  explainItTo: 'xp',
  breakingNews: 'bn',
  oneStarReview: 'rv',
  fakeHistory: 'fh',
  eraMashup: 'em',
  timelineSort: 'ts',
  estimate: 'es',
  realOrRemix: 'rr',
  anachronismHunt: 'ah',
  showdown: 'sd',
};

/** Missions missing here take no answer data. */
const answerSchemas: Partial<Record<MissionId, z.ZodTypeAny>> = {
  fakeHistory: fakeHistoryAnswer,
  timelineSort: timelineAnswer,
  estimate: estimateAnswer,
  realOrRemix: realOrRemixAnswer,
  anachronismHunt: anachronismAnswer,
};

/** A whole prompt as it sits in a pack. */
export const promptSchema = z
  .object({
    id: z.string(),
    game: z.enum(MISSION_IDS),
    era: z.enum([...ERAS, 'any']),
    tier: z.enum(TONES),
    text: z
      .string()
      .min(10)
      .max(PROMPT_TEXT_MAX)
      .refine((t) => t === t.trim() && !t.includes('  '), { message: 'stray spaces' }),
    answer: z.unknown(),
  })
  .strict()
  .superRefine((p, ctx) => {
    const id = new RegExp(`^${idPrefixes[p.game]}-${p.era}-[1-9]\\d*$`);
    if (!id.test(p.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['id'], message: 'id does not match' });
    }
    const schema = answerSchemas[p.game];
    const fits = schema ? schema.safeParse(p.answer).success : p.answer === undefined;
    if (!fits) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['answer'], message: 'bad answer data' });
    }
  });
