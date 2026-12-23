import { getUniversity } from '../../content/universities'
import type { SavedTarget } from '../domain/savedView'

/** What a Save button on a public page is given (SaveToggle.tsx). No Firebase here. */
export interface SaveToggleProps {
  target: SavedTarget
  /** The entry's English name, for screen readers where the page shows many Save buttons (department cards). */
  name?: string
  /** Where the button sits: under a page title (start) or under a card (end). */
  align?: 'start' | 'end'
  className?: string
}

/** Words added for screen readers after "Save": which entry, e.g. "Mechanical Engineering, Ajou University". */
export function saveContext(target: SavedTarget, name: string | undefined): string | undefined {
  if (!name) return undefined
  const university = target.kind === 'department' ? getUniversity(target.universityId)?.nameEn : undefined
  return university ? `${name}, ${university}` : name
}
