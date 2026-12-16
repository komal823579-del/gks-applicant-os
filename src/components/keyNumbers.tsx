import { GKSU_KEY_FACTS, KEY_FACTS_SOURCES, KEY_FACTS_YEAR } from '../content/gksu-2027/key-facts'
import { KeyFacts } from './fold'
import type { IconName } from './Icon'

const ICONS: IconName[] = ['wallet', 'wallet', 'school', 'book']

/** The scholarship's key numbers (2027 GKS-U), as tiles. */
export function GksuKeyNumbers({ className }: { className?: string }) {
  return (
    <KeyFacts
      label="Key numbers"
      className={className}
      facts={GKSU_KEY_FACTS.map((f, i) => ({ value: f.value, label: f.label, icon: ICONS[i], to: f.to }))}
      note={KEY_FACTS_YEAR}
      sourceIds={KEY_FACTS_SOURCES}
    />
  )
}
