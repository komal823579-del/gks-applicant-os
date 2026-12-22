import { useSyncExternalStore } from 'react'

/**
 * A marker on this device that someone is signed in, so the top bar can say "My workspace" instead of "Sign in"
 * without loading Firebase on every page (docs/phase-2/stage-2-plan.md §3). It holds no account details: only "1".
 *
 * The account code sets it when an account is ready and removes it on sign-out (src/workspace/auth/actions.ts). It
 * can be out of date, for example if the account was disabled elsewhere: the workspace pages then find out from
 * Firebase, show the sign-in step, and remove it.
 */

export const SIGNED_IN_HINT_KEY = 'gks-applicant-os:signed-in'

const listeners = new Set<() => void>()

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function readSignedInHint(): boolean {
  try {
    return storage()?.getItem(SIGNED_IN_HINT_KEY) === '1'
  } catch {
    return false
  }
}

export function writeSignedInHint(signedIn: boolean): void {
  if (readSignedInHint() === signedIn) return
  try {
    if (signedIn) storage()?.setItem(SIGNED_IN_HINT_KEY, '1')
    else storage()?.removeItem(SIGNED_IN_HINT_KEY)
  } catch {
    // Storage full or blocked: the top bar then just says "Sign in".
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Other tabs of the app signing in or out.
  const onStorage = (e: StorageEvent) => {
    if (e.key === SIGNED_IN_HINT_KEY || e.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** True when this device was signed in to the app the last time the account code ran. */
export function useSignedInHint(): boolean {
  return useSyncExternalStore(subscribe, readSignedInHint, () => false)
}
