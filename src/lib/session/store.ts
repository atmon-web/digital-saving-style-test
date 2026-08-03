import { assessmentSessionSchema, type AssessmentSession } from './types';

export const SESSION_STORAGE_KEY = 'digital-saving-style/session/v1';
export const SESSION_ARCHIVE_PREFIX = 'digital-saving-style/session/archive/';
export const SESSION_BROADCAST_CHANNEL = 'digital-saving-style-session';

export interface SessionBroadcastChannel {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage(message: AssessmentSession): void;
  close(): void;
}

export interface SessionStore {
  readonly persistent: boolean;
  read(): AssessmentSession | null;
  write(session: AssessmentSession): AssessmentSession;
  replace(session: AssessmentSession): AssessmentSession;
  clear(): void;
  subscribe(listener: (incoming: AssessmentSession) => void): () => void;
}

export interface CreateSessionStoreOptions {
  storage?: Storage | null;
  now?: () => number;
  broadcastChannelFactory?: ((name: string) => SessionBroadcastChannel) | null;
  eventTarget?: EventTarget | null;
}

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function browserBroadcastChannelFactory(): ((name: string) => SessionBroadcastChannel) | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  return (name) => new BroadcastChannel(name);
}

function parseSession(value: unknown): AssessmentSession | null {
  const legacyCandidate = value && typeof value === 'object'
    && 'testVersion' in value
    && typeof value.testVersion === 'string'
      ? {
          ...value,
          questionVersion: 'questionVersion' in value && value.questionVersion
            ? value.questionVersion
            : value.testVersion,
          scoringVersion: 'scoringVersion' in value && value.scoringVersion
            ? value.scoringVersion
            : value.testVersion,
        }
      : value;
  const parsed = assessmentSessionSchema.safeParse(legacyCandidate);
  return parsed.success ? parsed.data : null;
}

function parseStoredSession(value: string | null): AssessmentSession | null {
  if (value === null) return null;

  try {
    return parseSession(JSON.parse(value));
  } catch {
    return null;
  }
}

export function createSessionStore(options: CreateSessionStoreOptions = {}): SessionStore {
  const storage = options.storage === undefined ? browserStorage() : options.storage;
  const now = options.now ?? Date.now;
  const broadcastChannelFactory = options.broadcastChannelFactory === undefined
    ? browserBroadcastChannelFactory()
    : options.broadcastChannelFactory;
  const eventTarget = options.eventTarget === undefined
    ? (typeof window === 'undefined' ? null : window)
    : options.eventTarget;
  const listeners = new Set<(incoming: AssessmentSession) => void>();
  let persistent = storage !== null;
  let memorySession: AssessmentSession | null = null;
  let hasReadPersistentStorage = false;
  let storageListenerAttached = false;
  let channel: SessionBroadcastChannel | null = null;

  function closeChannel(target: SessionBroadcastChannel): void {
    target.onmessage = null;
    try {
      target.close();
    } catch {
      // Channel cleanup is best-effort and must not affect the local session.
    }
  }

  function openChannel(): void {
    if (!broadcastChannelFactory || channel) return;
    let created: SessionBroadcastChannel | null = null;
    try {
      created = broadcastChannelFactory(SESSION_BROADCAST_CHANNEL);
      created.onmessage = (event) => notifyIfConflict(event.data);
      channel = created;
    } catch {
      if (created) closeChannel(created);
      channel = null;
    }
  }

  function broadcast(session: AssessmentSession): void {
    if (channel) {
      try {
        channel.postMessage(session);
      } catch {
        // Cross-tab delivery is best-effort; the in-memory session remains usable.
      }
      return;
    }
    if (!broadcastChannelFactory) return;

    let sender: SessionBroadcastChannel | null = null;
    try {
      sender = broadcastChannelFactory(SESSION_BROADCAST_CHANNEL);
      sender.postMessage(session);
    } catch {
      // Persistent storage remains the fallback transport.
    } finally {
      if (sender) closeChannel(sender);
    }
  }

  function readPersistentSession(): AssessmentSession | null {
    if (!storage || !persistent) return null;

    try {
      return parseStoredSession(storage.getItem(SESSION_STORAGE_KEY));
    } catch {
      persistent = false;
      return null;
    }
  }

  function read(): AssessmentSession | null {
    if (memorySession !== null || hasReadPersistentStorage) return memorySession;

    memorySession = readPersistentSession();
    hasReadPersistentStorage = true;
    return memorySession;
  }

  function notifyIfConflict(candidate: unknown): void {
    const incoming = parseSession(candidate);
    const current = read();

    if (
      !incoming
      || !current
      || incoming.id !== current.id
      || incoming.revision <= current.revision
    ) {
      return;
    }

    for (const listener of listeners) listener(incoming);
  }

  const handleStorage: EventListener = (event): void => {
    if (!(event instanceof StorageEvent)) return;
    if (event.key !== SESSION_STORAGE_KEY || event.newValue === null) return;
    const incoming = parseStoredSession(event.newValue);
    if (incoming) notifyIfConflict(incoming);
  };

  function writeSession(
    session: AssessmentSession,
    archivePrevious: boolean,
  ): AssessmentSession {
    const validated = assessmentSessionSchema.parse(session);
    const previous = memorySession ?? readPersistentSession();
    const persisted = readPersistentSession();

    if (
      previous
      && persisted
      && persisted.id === previous.id
      && validated.id === previous.id
      && persisted.revision > previous.revision
    ) {
      notifyIfConflict(persisted);
      if (JSON.stringify(persisted) === JSON.stringify(validated)) {
        memorySession = validated;
        hasReadPersistentStorage = true;
        return validated;
      }
      return previous;
    }

    memorySession = validated;
    hasReadPersistentStorage = true;

    if (storage && persistent) {
      try {
        const archiveCandidate = persisted ?? previous;
        if (
          archiveCandidate
          && (archivePrevious || archiveCandidate.testVersion !== validated.testVersion)
        ) {
          storage.setItem(`${SESSION_ARCHIVE_PREFIX}${now()}`, JSON.stringify(archiveCandidate));
        }
        storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(validated));
      } catch {
        persistent = false;
      }
    }

    broadcast(validated);

    return validated;
  }

  function write(session: AssessmentSession): AssessmentSession {
    return writeSession(session, false);
  }

  function replace(session: AssessmentSession): AssessmentSession {
    return writeSession(session, true);
  }

  function clear(): void {
    memorySession = null;
    hasReadPersistentStorage = true;

    if (!storage || !persistent) return;
    try {
      storage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      persistent = false;
    }
  }

  function subscribe(listener: (incoming: AssessmentSession) => void): () => void {
    listeners.add(listener);
    openChannel();
    if (!channel && eventTarget && !storageListenerAttached) {
      eventTarget.addEventListener('storage', handleStorage);
      storageListenerAttached = true;
    }

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        if (channel) {
          const activeChannel = channel;
          channel = null;
          closeChannel(activeChannel);
        }
        if (eventTarget && storageListenerAttached) {
          eventTarget.removeEventListener('storage', handleStorage);
          storageListenerAttached = false;
        }
      }
    };
  }

  return {
    get persistent() {
      return persistent;
    },
    read,
    write,
    replace,
    clear,
    subscribe,
  };
}
