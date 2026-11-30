/** A Storage kept in a Map. Node's own localStorage shadows jsdom's in tests, so stub this in. */
export function memoryStorage(): Storage & { keys: () => string[] } {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    keys: () => [...data.keys()],
  };
}
