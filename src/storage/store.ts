import { createLocalStore, type KeyValueStore } from './kv'
import { STORAGE_KEY, defaultData, parseAppData, type AppData } from './schema'

type Listener = () => void

/**
 * Single source of truth for persisted app data. Works with React's
 * useSyncExternalStore: `getSnapshot` returns a stable object until data changes.
 */
export class AppStore {
  private data: AppData
  private listeners = new Set<Listener>()
  private readonly kv: KeyValueStore

  constructor(kv: KeyValueStore) {
    this.kv = kv
    this.data = this.read()
    kv.onExternalChange?.(STORAGE_KEY, () => {
      this.data = this.read()
      this.emit()
    })
  }

  get persistent(): boolean {
    return this.kv.persistent
  }

  private read(): AppData {
    const raw = this.kv.get(STORAGE_KEY)
    if (!raw) return defaultData()
    try {
      return parseAppData(JSON.parse(raw))
    } catch {
      return defaultData()
    }
  }

  private emit() {
    for (const l of this.listeners) l()
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): AppData => this.data

  update(recipe: (draft: AppData) => AppData): void {
    const next = { ...recipe(this.data), updatedAt: new Date().toISOString() }
    this.data = next
    this.kv.set(STORAGE_KEY, JSON.stringify(next))
    this.emit()
  }

  replace(data: AppData): void {
    this.update(() => data)
  }

  reset(): void {
    this.kv.remove(STORAGE_KEY)
    this.data = defaultData()
    this.emit()
  }
}

let singleton: AppStore | null = null

export function getStore(): AppStore {
  if (!singleton) singleton = new AppStore(createLocalStore())
  return singleton
}

/** For tests. */
export function setStore(store: AppStore): void {
  singleton = store
}
