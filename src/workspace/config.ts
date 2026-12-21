/**
 * Settings for the account features of Phase 2 (docs/phase-2/stage-1-plan.md §8).
 *
 * They come from VITE_FIREBASE_* variables at build time. The values are public by design: what protects
 * applicants' records is the access rules in firestore.rules, not these settings. A build without them (the
 * GitHub Pages build of main) has no account features and loads no Firebase code.
 *
 * This module must stay free of Firebase imports: the public pages import it to decide whether to show the
 * account link, and Firebase itself is loaded only on the account pages.
 */

export interface FirebaseSettings {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
}

/** Local copies of Firebase used by the automatic tests (firebase.json "emulators"). */
export interface EmulatorSettings {
  authUrl: string
  firestoreHost: string
  firestorePort: number
}

/** The emulator addresses; they must match firebase.json. */
export const EMULATOR_HOSTS: EmulatorSettings = {
  authUrl: 'http://127.0.0.1:9099',
  firestoreHost: '127.0.0.1',
  firestorePort: 8080,
}

export type EnvLike = Record<string, string | boolean | undefined>

function text(env: EnvLike, name: string): string | null {
  const value = env[name]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** The Firebase settings in `env`, or null unless all four are present. */
export function readFirebaseSettings(env: EnvLike): FirebaseSettings | null {
  const apiKey = text(env, 'VITE_FIREBASE_API_KEY')
  const authDomain = text(env, 'VITE_FIREBASE_AUTH_DOMAIN')
  const projectId = text(env, 'VITE_FIREBASE_PROJECT_ID')
  const appId = text(env, 'VITE_FIREBASE_APP_ID')
  if (!apiKey || !authDomain || !projectId || !appId) return null
  return { apiKey, authDomain, projectId, appId }
}

/** Emulator settings when `VITE_FIREBASE_EMULATORS` is "1" (test builds only), otherwise null. */
export function readEmulatorSettings(env: EnvLike): EmulatorSettings | null {
  return text(env, 'VITE_FIREBASE_EMULATORS') === '1' ? EMULATOR_HOSTS : null
}

export const FIREBASE_SETTINGS = readFirebaseSettings(import.meta.env)
export const EMULATORS = readEmulatorSettings(import.meta.env)

/** True when this build has account features. */
export const WORKSPACE_ENABLED = FIREBASE_SETTINGS !== null
