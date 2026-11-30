/** localStorage can throw (private mode, blocked storage); treat that as empty. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Reconnect just won't survive a refresh.
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to clean up.
  }
}

/** `?slot=N` namespaces tokens so same-origin iframes on /dev get separate seats. */
export function parseSlot(raw: string | null): string | null {
  return raw && /^\d{1,2}$/.test(raw) ? raw : null;
}

export function playerTokenKey(code: string, slot: string | null): string {
  return slot ? `partybox:${code}:slot${slot}` : `partybox:${code}`;
}

export const playerToken = {
  get: (code: string, slot: string | null) => read(playerTokenKey(code, slot)),
  set: (code: string, slot: string | null, token: string) =>
    write(playerTokenKey(code, slot), token),
  clear: (code: string, slot: string | null) => remove(playerTokenKey(code, slot)),
};

/** The name this device last joined with, prefilled next time. */
export const lastName = {
  get: () => read('partybox:lastName') ?? '',
  set: (name: string) => write('partybox:lastName', name),
};

export interface HostSession {
  code: string;
  hostToken: string;
}

const HOST_KEY = 'partybox:host';

export const hostSession = {
  get(): HostSession | null {
    const raw = read(HOST_KEY);
    if (!raw) return null;
    try {
      const value = JSON.parse(raw) as Partial<HostSession>;
      return typeof value.code === 'string' && typeof value.hostToken === 'string'
        ? { code: value.code, hostToken: value.hostToken }
        : null;
    } catch {
      return null;
    }
  },
  set: (session: HostSession) => write(HOST_KEY, JSON.stringify(session)),
  clear: () => remove(HOST_KEY),
};

/** How many of this seat's secrets the player has already dismissed. */
export const seenSecrets = {
  get(seatKey: string): number {
    const n = Number(read(`${seatKey}:seen`));
    return Number.isInteger(n) && n > 0 ? n : 0;
  },
  set: (seatKey: string, count: number) => write(`${seatKey}:seen`, String(count)),
};

/** The TV herald's mute switch and chosen voice. */
export const heraldPrefs = {
  get(): { muted: boolean; voiceURI: string | null } {
    return {
      muted: read('partybox:herald:muted') === '1',
      voiceURI: read('partybox:herald:voice'),
    };
  },
  setMuted: (muted: boolean) => write('partybox:herald:muted', muted ? '1' : '0'),
  setVoice: (uri: string | null) =>
    uri ? write('partybox:herald:voice', uri) : remove('partybox:herald:voice'),
};

/** Cambio's TV: whether the synthesized card sounds are muted. */
export const cambioPrefs = {
  soundMuted: () => read('partybox:cambio:soundMuted') === '1',
  setSoundMuted: (muted: boolean) => write('partybox:cambio:soundMuted', muted ? '1' : '0'),
};

export const timecrewPrefs = {
  soundMuted: () => read('partybox:timecrew:soundMuted') === '1',
  setSoundMuted: (muted: boolean) => write('partybox:timecrew:soundMuted', muted ? '1' : '0'),
};

const draftPrefix = (seatKey: string) => `${seatKey}:draft:`;

function keysWith(prefix: string): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(
      (k): k is string => k !== null && k.startsWith(prefix),
    );
  } catch {
    return [];
  }
}

/**
 * Half-typed answers, so a refresh mid-writing keeps them. Keys are
 * `<seatKey>:draft:<round>:<step>`; the step says which screen the draft belongs to.
 */
export const drafts = {
  key: (seatKey: string, round: number, step: string) => `${draftPrefix(seatKey)}${round}:${step}`,
  get: (key: string): string | null => read(key),
  set: (key: string, value: string) => write(key, value),
  clear: (key: string) => remove(key),
  /** Every draft this seat saved, in any game. */
  clearSeat(seatKey: string): void {
    for (const key of keysWith(draftPrefix(seatKey))) remove(key);
  },
  /** Drafts from rounds before `round`. */
  pruneBefore(seatKey: string, round: number): void {
    const prefix = draftPrefix(seatKey);
    for (const key of keysWith(prefix)) {
      const saved = Number(key.slice(prefix.length).split(':')[0]);
      if (!Number.isInteger(saved) || saved < round) remove(key);
    }
  },
};
