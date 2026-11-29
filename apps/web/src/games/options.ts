/** One host option as the generic TV options panel draws it. Labels come from the game's theme. */
interface BaseField {
  key: string;
  label: string;
  hint?: string;
  /** Hidden unless this returns true for the current values. */
  visibleWhen?: (values: Record<string, unknown>) => boolean;
}

/** A choice that asks before it applies, sending `patch` instead of just its value. */
export interface ChoiceConfirm {
  message: string;
  yes: string;
  no: string;
  patch: Record<string, unknown>;
}

export type OptionField =
  | (BaseField & {
      kind: 'choice';
      choices: { value: string | number; label: string; confirm?: ChoiceConfirm }[];
    })
  | (BaseField & { kind: 'boolean' })
  | (BaseField & { kind: 'integer'; min: number; max: number; step?: number });
