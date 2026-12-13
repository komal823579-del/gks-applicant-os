import { GKSU_2027_REQUIREMENTS } from '../gksu-2027/requirements'
import type { Requirement } from '../model'

const BY_ID = new Map(GKSU_2027_REQUIREMENTS.map((r) => [r.id, r]))

/** The verified 2027 GKS-U requirement records with these ids, in the order given. Unknown ids are an error. */
export function requirementsFor(ids: string[]): Requirement[] {
  return ids.map((id) => {
    const r = BY_ID.get(id)
    if (!r) throw new Error(`Unknown requirement ${id}`)
    return r
  })
}

/** True when a 2027 GKS-U requirement record has this id. */
export function hasRequirement(id: string): boolean {
  return BY_ID.has(id)
}
