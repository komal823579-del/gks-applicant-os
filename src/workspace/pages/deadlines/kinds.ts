import type { IconName } from '../../../components/Icon'
import type { DeadlineKind } from '../../domain/deadlines'
import type { ChipTone } from '../../ui/tones'

/** How each kind of deadline looks: Official in the app's official tone with its shield, the person's own in their colours (D45). */
export const KIND_CHIPS: Record<DeadlineKind, { label: string; tone: ChipTone; icon?: IconName }> = {
  official: { label: 'Official', tone: 'brand', icon: 'shield' },
  personal: { label: 'Personal', tone: 'violet' },
  milestone: { label: 'Milestone', tone: 'emerald', icon: 'flag' },
}

/** The icon of a deadline's heading. */
export const KIND_ICONS: Record<DeadlineKind, IconName> = { official: 'shield', personal: 'calendar', milestone: 'flag' }
