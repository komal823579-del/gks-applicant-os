import { doc, getDoc, runTransaction, serverTimestamp, updateDoc, type DocumentReference, type Timestamp } from 'firebase/firestore'
import { getFirebase } from '../firebase'
import {
  emptyProfileFields,
  PRIVACY_NOTICE_VERSION,
  PROFILE_FIELDS,
  PROFILE_SCHEMA_VERSION,
  profileProblems,
  type ProfileFields,
  type ProfileProblem,
} from '../domain/profile'

/**
 * The private profile record, `users/{uid}` (docs/phase-2/stage-1-plan.md §3, §5). The pages never call Firestore
 * themselves; they go through these functions (PRD §22.3).
 *
 * firestore.rules accepts a profile only from its verified owner, with every key present and valid, `createdAt` and
 * `updatedAt` equal to the server's time of the request, and `createdAt` never changed afterwards.
 */

/** A profile as stored. */
export interface StoredProfile extends ProfileFields {
  schemaVersion: number
  noticeVersion: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** Refused before sending: the fields break the rules in src/workspace/domain/profile.ts. */
export class ProfileValidationError extends Error {
  readonly problems: ProfileProblem[]
  constructor(problems: ProfileProblem[]) {
    super(`Profile fields not valid: ${problems.map((p) => p.field).join(', ')}`)
    this.name = 'ProfileValidationError'
    this.problems = problems
  }
}

function profileRef(uid: string): DocumentReference {
  return doc(getFirebase().db, 'users', uid)
}

/** The person's profile, or null when it has not been created yet. */
export async function getProfile(uid: string): Promise<StoredProfile | null> {
  const snapshot = await getDoc(profileRef(uid))
  return snapshot.exists() ? (snapshot.data() as StoredProfile) : null
}

/** A new profile: every key present, planning fields empty, both times set by the server. */
export function newProfileData() {
  return {
    ...emptyProfileFields(),
    schemaVersion: PROFILE_SCHEMA_VERSION,
    noticeVersion: PRIVACY_NOTICE_VERSION,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
}

/**
 * Creates the profile if it does not exist yet, in one transaction (PRD §19.1): read, then write only if nothing
 * is there. Tapping twice, or two tabs at once, cannot create it twice or overwrite an existing profile: if another
 * write gets in first, Firestore runs the transaction again and it then finds the profile.
 */
export async function ensureProfile(uid: string): Promise<'created' | 'existing'> {
  const ref = profileRef(uid)
  return runTransaction(getFirebase().db, async (transaction) => {
    const snapshot = await transaction.get(ref)
    if (snapshot.exists()) return 'existing'
    transaction.set(ref, newProfileData())
    return 'created'
  })
}

/**
 * Saves the person's fields. `fields` is the whole set as it should be stored; `saved` is the profile as last read,
 * so only what changed is sent.
 *
 * Checked here first with the same rules as firestore.rules: nothing is sent if a field is wrong. Then sends only
 * the person-editable keys whose value differs from `saved`, with the server's time as `updatedAt`, and nothing at
 * all when nothing changed. `createdAt`, `schemaVersion` and `noticeVersion` are never sent and so stay as stored:
 * Firestore checks an update against the whole document as it would be afterwards (`request.resource.data`), which
 * still has every key. Returns the keys that were sent (without `updatedAt`).
 */
export async function updateProfile(uid: string, fields: ProfileFields, saved: ProfileFields): Promise<(keyof ProfileFields)[]> {
  const problems = profileProblems(fields)
  if (problems.length > 0) throw new ProfileValidationError(problems)
  // Only the person-editable keys, so nothing else can slip into the write.
  const changed = PROFILE_FIELDS.filter((key) => fields[key] !== saved[key])
  if (changed.length === 0) return []
  const data = Object.fromEntries(changed.map((key) => [key, fields[key]]))
  await updateDoc(profileRef(uid), { ...data, updatedAt: serverTimestamp() })
  return changed
}
