import { z } from 'zod';
import { BOOST_ITEMS, ERAS, ITEM_IDS, REPAIR_ITEMS } from './ids.js';
import { ANSWER_MAX, MAX_DUELS } from './rules.js';

const id = z.string().min(1).max(64);

/** What a mission can be answered with. Each mission accepts the kinds it needs. */
export const answerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), text: z.string().max(ANSWER_MAX) }),
  z.object({ kind: z.literal('number'), value: z.number().finite() }),
  z.object({ kind: z.literal('order'), ids: z.array(id).min(1).max(10) }),
  z.object({ kind: z.literal('choices'), picks: z.array(z.number().int().min(0)).max(10) }),
]);
export type Answer = z.infer<typeof answerSchema>;

/** Everything a phone may send. */
export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('roll') }),
  z.object({ type: z.literal('useBoost'), item: z.enum(BOOST_ITEMS) }),
  z.object({ type: z.literal('pass') }),
  z.object({ type: z.literal('chooseFork'), spaceId: id }),
  z.object({ type: z.literal('buy'), item: z.enum(ITEM_IDS) }),
  z.object({ type: z.literal('challenge'), targetId: id }),
  z.object({
    type: z.literal('useItem'),
    item: z.enum(REPAIR_ITEMS),
    targetId: id.optional(),
    era: z.enum(ERAS).optional(),
  }),
  z.object({
    type: z.literal('submit'),
    answer: answerSchema,
    /** Which duel this answers, while duels write together. Your first unanswered one if absent. */
    duel: z
      .number()
      .int()
      .min(0)
      .max(MAX_DUELS - 1)
      .optional(),
  }),
  z.object({ type: z.literal('crewPick'), answerId: id }),
  /** Replaces your ballot for this stage; `final` finishes it. */
  z.object({ type: z.literal('vote'), answerIds: z.array(id).max(20), final: z.boolean() }),
]);
export type ClientAction = z.infer<typeof actionSchema>;

/** Sent by the room itself, never by a phone, with `ROOM_ACTOR` as the player id. */
export const roomActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('tick'), now: z.number().finite().nonnegative() }),
  z.object({ type: z.literal('hideAnswer'), answerId: id }),
  z.object({ type: z.literal('skip') }),
]);
export type RoomAction = z.infer<typeof roomActionSchema>;

export const ROOM_ACTOR = '@room';

export type TimecrewAction = ClientAction | RoomAction;
