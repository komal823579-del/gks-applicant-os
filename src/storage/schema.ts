import type { ProgramId, TrackId } from '../legacy/content/types'
import { DOC_STATUS_ORDER, type DocStatus } from '../legacy/domain/progress'

/**
 * Everything the app stores on the device. Only non-sensitive preferences and progress:
 * no names, dates of birth, grades or document contents. Eligibility answers are never stored.
 */
export const SCHEMA_VERSION = 1
export const STORAGE_KEY = 'gks-applicant-os:data'
export const EXPORT_APP_ID = 'gks-applicant-os'
export const MAX_IMPORT_BYTES = 200_000

export interface Profile {
  program: ProgramId | null
  levelId: string | null
  track: TrackId | 'undecided'
}

export interface AppData {
  schemaVersion: typeof SCHEMA_VERSION
  profile: Profile
  /** Ids of completed journey tasks. */
  tasks: Record<string, true>
  documents: Record<string, DocStatus>
  ui: {
    installHintDismissed: boolean
    lastSeenContentVersion: string | null
  }
  updatedAt: string | null
}

export function defaultData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { program: null, levelId: null, track: 'undecided' },
    tasks: {},
    documents: {},
    ui: { installHintDismissed: false, lastSeenContentVersion: null },
    updatedAt: null,
  }
}

const PROGRAMS: ProgramId[] = ['gks-u', 'gks-g']
const TRACKS: (TrackId | 'undecided')[] = ['embassy', 'university', 'undecided']
const ID_PATTERN = /^[a-z0-9-]{1,64}$/

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function cleanId(v: unknown): string | null {
  return typeof v === 'string' && ID_PATTERN.test(v) ? v : null
}

/**
 * Turns anything read from storage or an import file into valid AppData.
 * Unknown or malformed fields are dropped rather than trusted. Future schema
 * versions add their migrations here.
 */
export function parseAppData(raw: unknown): AppData {
  const data = defaultData()
  if (!isRecord(raw)) return data

  if (isRecord(raw.profile)) {
    const p = raw.profile
    if (PROGRAMS.includes(p.program as ProgramId)) data.profile.program = p.program as ProgramId
    data.profile.levelId = cleanId(p.levelId)
    if (TRACKS.includes(p.track as TrackId)) data.profile.track = p.track as TrackId
  }

  if (isRecord(raw.tasks)) {
    for (const [k, v] of Object.entries(raw.tasks)) {
      if (v === true && cleanId(k)) data.tasks[k] = true
    }
  }

  if (isRecord(raw.documents)) {
    for (const [k, v] of Object.entries(raw.documents)) {
      if (cleanId(k) && DOC_STATUS_ORDER.includes(v as DocStatus) && v !== 'todo') {
        data.documents[k] = v as DocStatus
      }
    }
  }

  if (isRecord(raw.ui)) {
    data.ui.installHintDismissed = raw.ui.installHintDismissed === true
    data.ui.lastSeenContentVersion =
      typeof raw.ui.lastSeenContentVersion === 'string' && raw.ui.lastSeenContentVersion.length <= 32
        ? raw.ui.lastSeenContentVersion
        : null
  }

  if (typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))) {
    data.updatedAt = raw.updatedAt
  }
  return data
}

export interface ExportFile {
  app: typeof EXPORT_APP_ID
  schemaVersion: number
  exportedAt: string
  data: AppData
}

export function toExportFile(data: AppData, now = new Date()): ExportFile {
  return { app: EXPORT_APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data }
}

export type ImportResult = { ok: true; data: AppData } | { ok: false; error: string }

export function parseImportFile(text: string): ImportResult {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'This file is too large to be a GKS Applicant OS backup.' }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (!isRecord(parsed) || parsed.app !== EXPORT_APP_ID || !isRecord(parsed.data)) {
    return { ok: false, error: 'This is not a GKS Applicant OS backup file.' }
  }
  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'This backup was made by a newer version of the app. Reload the app and try again.' }
  }
  return { ok: true, data: parseAppData(parsed.data) }
}
