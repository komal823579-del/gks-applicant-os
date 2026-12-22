import { initializeApp, type FirebaseApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache, type Firestore } from 'firebase/firestore'
import { EMULATORS, FIREBASE_SETTINGS } from './config'

/**
 * The connection to Firebase (docs/phase-2/stage-1-plan.md §2), started on first use.
 *
 * Only the account pages import this file, and they are loaded on demand, so the public pages never download
 * Firebase. A build without Firebase settings does not contain it at all (see the account routes in
 * src/app/routes.tsx).
 *
 * - Sign-in state is kept in the browser's IndexedDB, or in localStorage where IndexedDB is not available, until
 *   sign-out. The pop-up/redirect module is left out: it is only needed for Google-style sign-in.
 * - Firestore keeps what it reads in memory only, never on the device (device storage is decided with sync, Stage 6).
 */

export interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Firestore
}

let services: FirebaseServices | null = null

export function getFirebase(): FirebaseServices {
  if (services) return services
  if (!FIREBASE_SETTINGS) throw new Error('This build has no Firebase settings.')
  const app = initializeApp(FIREBASE_SETTINGS)
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
  // Firebase: connect to the emulator straight after initializeAuth, before anything uses it.
  if (EMULATORS) connectAuthEmulator(auth, EMULATORS.authUrl, { disableWarnings: true })
  const db = initializeFirestore(app, { localCache: memoryLocalCache() })
  if (EMULATORS) connectFirestoreEmulator(db, EMULATORS.firestoreHost, EMULATORS.firestorePort)
  services = { app, auth, db }
  return services
}
