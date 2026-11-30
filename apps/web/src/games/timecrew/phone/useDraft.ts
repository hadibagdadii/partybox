import { useCallback, useState } from 'react';
import { drafts } from '../../../lib/storage';

/**
 * A value that survives a refresh: kept in local storage under `key` as it changes. `clear` drops
 * it once sent. A null key keeps it in memory only.
 */
export function useDraft(
  key: string | null,
  initial = '',
): [string, (v: string) => void, () => void] {
  const [value, setValue] = useState(() => (key ? drafts.get(key) : null) ?? initial);
  const set = useCallback(
    (next: string) => {
      setValue(next);
      if (key) drafts.set(key, next);
    },
    [key],
  );
  const clear = useCallback(() => {
    if (key) drafts.clear(key);
  }, [key]);
  return [value, set, clear];
}
