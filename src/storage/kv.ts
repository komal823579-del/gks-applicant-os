/**
 * Minimal storage interface. Phase 1 uses the browser's localStorage; a later phase can
 * add a cloud-synced implementation behind the same interface without touching the UI.
 */
export interface KeyValueStore {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
  /** Subscribe to changes made by other tabs/windows. Returns an unsubscribe function. */
  onExternalChange?(key: string, callback: () => void): () => void
  /** False when the browser refused storage (e.g. some private modes) and data lives in memory only. */
  readonly persistent: boolean
}

export function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>()
  return {
    persistent: false,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
  }
}

export function createLocalStore(): KeyValueStore {
  try {
    const probe = '__gks_os_probe__'
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
  } catch {
    return createMemoryStore()
  }
  return {
    persistent: true,
    get: (k) => {
      try {
        return window.localStorage.getItem(k)
      } catch {
        return null
      }
    },
    set: (k, v) => {
      try {
        window.localStorage.setItem(k, v)
      } catch {
        // Quota exceeded or storage disabled mid-session: keep working from memory.
      }
    },
    remove: (k) => {
      try {
        window.localStorage.removeItem(k)
      } catch {
        // ignore
      }
    },
    onExternalChange: (key, callback) => {
      const handler = (e: StorageEvent) => {
        if (e.key === key || e.key === null) callback()
      }
      window.addEventListener('storage', handler)
      return () => window.removeEventListener('storage', handler)
    },
  }
}
