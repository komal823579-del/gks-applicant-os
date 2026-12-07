import type { LevelId, ProgramId, TrackId } from '../content/model'
import type { StageId } from '../content/stages'

/**
 * Everything the app stores on the device (PRD §10.5, §12): choices and
 * progress, plus what the user types into the Writing workspace, the
 * Interview notes and the Expense planner. The app never asks for names,
 * dates of birth, grades or passport numbers, and eligibility answers are
 * never stored. Nothing leaves the device unless the user exports it.
 *
 * Version 2 replaces version 1 (the earlier build). Data from version 1 is
 * migrated when it is read or imported.
 */
export const SCHEMA_VERSION = 2
export const STORAGE_KEY = 'gks-applicant-os:data'
export const EXPORT_APP_ID = 'gks-applicant-os'
export const MAX_IMPORT_BYTES = 2_000_000
/** Longest text kept for one writing section (about 3,000 words). */
export const MAX_DRAFT_CHARS = 20_000
/** Longest text kept for one interview note. */
export const MAX_NOTE_CHARS = 4_000
/** Longest label of an expense line the user adds. */
export const MAX_LABEL_CHARS = 80
/** Most entries kept in each of writing, interview notes and expense lines. */
export const MAX_ENTRIES = 60
/** Largest amount accepted in the Expense planner. */
export const MAX_AMOUNT = 1_000_000_000

export type CountryChoice = 'IN' | 'other'

export interface Profile {
  /** Start Here stage the user picked. */
  stage: StageId | null
  program: ProgramId | null
  level: LevelId | null
  track: TrackId | 'undecided'
  country: CountryChoice | null
}

/** Currencies the Expense planner offers for the user's own estimates. */
export type Currency = 'INR' | 'KRW' | 'USD'
export const CURRENCIES: Currency[] = ['INR', 'KRW', 'USD']

/** One line of the user's budget. Amounts are the user's own estimates. */
export interface ExpenseLine {
  /** The user's name for a line they added ("custom-…" ids); planner categories use their own title. */
  label?: string
  /** The user's estimate in the chosen currency; null until entered. */
  amount: number | null
  /** The user marked the line as not needed. */
  skip?: true
}

export interface ExpensePlan {
  currency: Currency
  /** By planner category id, or "custom-…" for lines the user added. */
  lines: Record<string, ExpenseLine>
}

export interface InterviewNotes {
  /** The user's notes, by practice question id. */
  notes: Record<string, string>
  /** Practice questions the user marked as practised. */
  practised: Record<string, true>
}

/** Progress of a checklist item or document. 'todo' is never stored. */
export type ProgressStatus = 'todo' | 'in-progress' | 'done' | 'na'

export interface AppData {
  schemaVersion: typeof SCHEMA_VERSION
  profile: Profile
  /** Master Checklist item statuses, by item id. */
  checklist: Record<string, ProgressStatus>
  /** Completed roadmap steps, by step id. */
  roadmap: Record<string, true>
  /** Document preparation statuses, by document id. */
  documents: Record<string, ProgressStatus>
  /** Writing workspace drafts (Personal Statement, Study Plan), by section id. */
  writing: Record<string, string>
  interview: InterviewNotes
  expenses: ExpensePlan
  ui: {
    installHintDismissed: boolean
    lastSeenContentVersion: string | null
  }
  updatedAt: string | null
}

export function defaultData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { stage: null, program: null, level: null, track: 'undecided', country: null },
    checklist: {},
    roadmap: {},
    documents: {},
    writing: {},
    interview: { notes: {}, practised: {} },
    expenses: { currency: 'INR', lines: {} },
    ui: { installHintDismissed: false, lastSeenContentVersion: null },
    updatedAt: null,
  }
}

const STAGE_IDS: StageId[] = ['exploring', 'eligibility', 'preparing', 'documents', 'waiting', 'selected', 'pre-departure', 'in-korea']
const PROGRAMS: ProgramId[] = ['gks-u', 'gks-g']
const LEVELS: LevelId[] = ['associate', 'bachelor', 'master', 'doctoral']
const LEVELS_BY_PROGRAM: Record<ProgramId, LevelId[]> = { 'gks-u': ['associate', 'bachelor'], 'gks-g': ['master', 'doctoral'] }
const TRACKS: (TrackId | 'undecided')[] = ['embassy', 'university', 'undecided']
const COUNTRIES: CountryChoice[] = ['IN', 'other']
export const PROGRESS_STATUSES: ProgressStatus[] = ['todo', 'in-progress', 'done', 'na']
/** Version 1 stored the graduate master's level as "masters". */
const LEGACY_LEVELS: Record<string, LevelId> = { masters: 'master' }
const ID_PATTERN = /^[a-z0-9-]{1,64}$/

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return allowed.includes(value as T) ? (value as T) : null
}

/** True when the level belongs to the programme (a GKS-U level never goes with GKS-G). */
export function levelFitsProgram(level: LevelId | null, program: ProgramId | null): boolean {
  return level === null || program === null || LEVELS_BY_PROGRAM[program].includes(level)
}

function parseStatuses(raw: unknown): Record<string, ProgressStatus> {
  const out: Record<string, ProgressStatus> = {}
  if (!isRecord(raw)) return out
  for (const [k, v] of Object.entries(raw)) {
    const status = oneOf(v, PROGRESS_STATUSES)
    if (ID_PATTERN.test(k) && status && status !== 'todo') out[k] = status
  }
  return out
}

/** Text entries by id: unknown ids and non-text values are dropped, long texts are cut to `max`. */
function parseTexts(raw: unknown, max: number): Record<string, string> {
  const out: Record<string, string> = {}
  if (!isRecord(raw)) return out
  for (const [k, v] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_ENTRIES) break
    if (ID_PATTERN.test(k) && typeof v === 'string' && v.trim() !== '') out[k] = v.slice(0, max)
  }
  return out
}

function parseFlags(raw: unknown): Record<string, true> {
  const out: Record<string, true> = {}
  if (!isRecord(raw)) return out
  for (const [k, v] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_ENTRIES * 2) break
    if (v === true && ID_PATTERN.test(k)) out[k] = true
  }
  return out
}

/** An amount the user typed: a finite number from 0 to MAX_AMOUNT, or null. */
export function validAmount(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_AMOUNT ? v : null
}

function parseExpenses(raw: unknown): ExpensePlan {
  const plan: ExpensePlan = { currency: 'INR', lines: {} }
  if (!isRecord(raw)) return plan
  plan.currency = oneOf(raw.currency, CURRENCIES) ?? 'INR'
  if (!isRecord(raw.lines)) return plan
  for (const [k, v] of Object.entries(raw.lines)) {
    if (Object.keys(plan.lines).length >= MAX_ENTRIES) break
    if (!ID_PATTERN.test(k) || !isRecord(v)) continue
    const line: ExpenseLine = { amount: validAmount(v.amount) }
    if (typeof v.label === 'string' && v.label.trim() !== '') line.label = v.label.trim().slice(0, MAX_LABEL_CHARS)
    if (v.skip === true) line.skip = true
    // A line the user added needs a name; an empty planner line is not worth keeping.
    if (k.startsWith('custom-') ? line.label === undefined : line.amount === null && !line.skip) continue
    plan.lines[k] = line
  }
  return plan
}

/** Brings data written by an older version to the current shape, before it is validated. */
function upgrade(raw: Record<string, unknown>): Record<string, unknown> {
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1
  if (version >= 2) return raw
  // Version 1: profile { program, levelId, track }; journey tasks; document statuses.
  // Journey tasks have no equivalent in version 2 and are dropped. Document ids
  // are kept; ids the Document Guide does not know are ignored there.
  const p = isRecord(raw.profile) ? raw.profile : {}
  const levelId = typeof p.levelId === 'string' ? (LEGACY_LEVELS[p.levelId] ?? p.levelId) : null
  return { ...raw, schemaVersion: 2, profile: { program: p.program, level: levelId, track: p.track }, tasks: undefined }
}

/**
 * Turns anything read from storage or an import file into valid AppData.
 * Unknown or malformed fields are dropped rather than trusted.
 */
export function parseAppData(input: unknown): AppData {
  const data = defaultData()
  if (!isRecord(input)) return data
  const raw = upgrade(input)

  if (isRecord(raw.profile)) {
    const p = raw.profile
    data.profile.stage = oneOf(p.stage, STAGE_IDS)
    data.profile.program = oneOf(p.program, PROGRAMS)
    data.profile.level = oneOf(p.level, LEVELS)
    if (!levelFitsProgram(data.profile.level, data.profile.program)) data.profile.level = null
    data.profile.track = oneOf(p.track, TRACKS) ?? 'undecided'
    data.profile.country = oneOf(p.country, COUNTRIES)
  }

  data.checklist = parseStatuses(raw.checklist)
  data.documents = parseStatuses(raw.documents)

  if (isRecord(raw.roadmap)) {
    for (const [k, v] of Object.entries(raw.roadmap)) {
      if (v === true && ID_PATTERN.test(k)) data.roadmap[k] = true
    }
  }

  data.writing = parseTexts(raw.writing, MAX_DRAFT_CHARS)
  if (isRecord(raw.interview)) {
    data.interview = { notes: parseTexts(raw.interview.notes, MAX_NOTE_CHARS), practised: parseFlags(raw.interview.practised) }
  }
  data.expenses = parseExpenses(raw.expenses)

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
  // Older backups carry their version on the file, not always on the data.
  const data = { schemaVersion: parsed.schemaVersion, ...parsed.data }
  return { ok: true, data: parseAppData(data) }
}
