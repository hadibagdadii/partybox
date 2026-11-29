/**
 * The answer data each mission expects in `Prompt.answer`. Everything here is secret until the
 * reveal except what a mission chooses to show.
 */
import { z } from 'zod';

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
