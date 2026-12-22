import { useCallback, useEffect, useRef, useState } from 'react'
import { MESSAGES, errorCode } from '../auth/messages'
import { PROFILE_FIELDS, type ProfileFields, type ProfileProblem } from '../domain/profile'
import { getProfile, ProfileValidationError, updateProfile, type StoredProfile } from './profileRepository'

/**
 * The signed-in person's profile record for the workspace pages (docs/phase-2/stage-2-plan.md §5): read once when the
 * page opens, saved field by field, and read again after a save. Use it under WorkspaceGate, which gives each
 * account its own copy of the page, so one account's profile can never show while another is signed in.
 */

export type ProfileLoad =
  | { state: 'loading' }
  | { state: 'loaded'; profile: StoredProfile }
  /** Signed in and verified, but no record: setting up the account did not finish. */
  | { state: 'missing' }
  | { state: 'error'; message: string }

export type SaveResult =
  | { ok: true; changed: (keyof ProfileFields)[] }
  | { ok: false; message: string; problems?: ProfileProblem[] }

/** How long a save may take before the page says so. The save itself is not cancelled. */
export const SAVE_SLOW_MS = 15_000

export const PROFILE_MESSAGES = {
  loadFailed: 'We couldn’t open your profile. Check your connection and try again.',
  noAccess: 'We couldn’t open your profile. Sign out, sign in again, and try once more.',
  saveFailed: 'We couldn’t save your changes. They’re still on this screen: try again.',
  saveSlow: 'Saving is taking longer than usual. Your changes are still on this screen. Check your connection, then save again.',
  offline: 'You’re offline. Your changes are still on this screen: save again when you’re back online.',
  fixFields: 'Some details need a change before they can be saved.',
  noProfile: 'Your account isn’t fully set up yet.',
} as const

/** The fields a person can edit, taken from a stored profile. */
export function profileFields(profile: StoredProfile): ProfileFields {
  return Object.fromEntries(PROFILE_FIELDS.map((key) => [key, profile[key]])) as unknown as ProfileFields
}

function loadMessage(error: unknown): string {
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return PROFILE_MESSAGES.noAccess
  if (code === 'unavailable' && typeof navigator !== 'undefined' && navigator.onLine === false) return MESSAGES.offline
  return PROFILE_MESSAGES.loadFailed
}

function saveMessage(error: unknown): string {
  const code = errorCode(error)
  if (code === 'permission-denied' || code === 'unauthenticated') return PROFILE_MESSAGES.noAccess
  return PROFILE_MESSAGES.saveFailed
}

const SLOW = Symbol('slow')
const LOADING: ProfileLoad = { state: 'loading' }

export function useProfileRecord(uid: string) {
  const [attempt, setAttempt] = useState(0)
  // What was read, for which read (account and attempt): a new read shows "loading" until it answers.
  const key = `${uid}#${attempt}`
  const [result, setResult] = useState<{ key: string; load: ProfileLoad } | null>(null)
  const load: ProfileLoad = result?.key === key ? result.load : LOADING
  const keyRef = useRef(key)
  useEffect(() => {
    keyRef.current = key
  }, [key])
  const mounted = useRef(true)
  // The profile as last read, for saves started before a re-render.
  const current = useRef<StoredProfile | null>(null)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const readKey = `${uid}#${attempt}`
    getProfile(uid).then(
      (profile) => {
        if (cancelled) return
        current.current = profile
        setResult({ key: readKey, load: profile ? { state: 'loaded', profile } : { state: 'missing' } })
      },
      (error: unknown) => {
        if (!cancelled) setResult({ key: readKey, load: { state: 'error', message: loadMessage(error) } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [uid, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  /**
   * Saves `fields` (the whole set as it should be). Only what differs from the profile as last read is sent, so two
   * parts of a page saved one after the other don't undo each other. Nothing is reported as saved until Firestore has
   * confirmed it.
   */
  const save = useCallback(
    async (fields: ProfileFields): Promise<SaveResult> => {
      const saved = current.current
      if (!saved) return { ok: false, message: PROFILE_MESSAGES.noProfile }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, message: PROFILE_MESSAGES.offline }
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const write = updateProfile(uid, fields, profileFields(saved))
        const slow = new Promise<typeof SLOW>((resolve) => {
          timer = setTimeout(() => resolve(SLOW), SAVE_SLOW_MS)
        })
        const changed = await Promise.race([write, slow])
        if (changed === SLOW) return { ok: false, message: PROFILE_MESSAGES.saveSlow }
        if (changed.length > 0) {
          // What was sent is stored; read the record again for the server's time, keeping the sent values if that fails.
          const merged: StoredProfile = { ...saved, ...Object.fromEntries(changed.map((key) => [key, fields[key]])) }
          current.current = merged
          let fresh: StoredProfile | null = merged
          try {
            fresh = (await getProfile(uid)) ?? merged
          } catch {
            fresh = merged
          }
          current.current = fresh
          if (mounted.current) setResult({ key: keyRef.current, load: { state: 'loaded', profile: fresh } })
        }
        return { ok: true, changed }
      } catch (error) {
        if (error instanceof ProfileValidationError) return { ok: false, message: PROFILE_MESSAGES.fixFields, problems: error.problems }
        return { ok: false, message: saveMessage(error) }
      } finally {
        clearTimeout(timer)
      }
    },
    [uid],
  )

  return { load, reload, save }
}
