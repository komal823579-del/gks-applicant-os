import { DOCUMENT_REQUIREMENT_LABELS, DOCUMENT_STATUS_LABELS, STEP_STATUS_LABELS, type DocumentFields, type DocumentRequirement, type DocumentStatus } from '../../domain/documents'
import { expiryState, type DocumentFlags } from '../../domain/documentSets'
import { Chip } from '../../ui/parts'
import { dayLabel } from '../roadmap/format'
import { DOCUMENT_REQUIREMENT_TONES, DOCUMENT_STATUS_TONES, STEP_TONES, STEPS } from './format'

/** Small pieces shared by My documents and the document page (docs/phase-2/stage-4-plan.md §3). */

export function DocumentStatusChip({ status }: { status: DocumentStatus }) {
  return (
    <Chip tone={DOCUMENT_STATUS_TONES[status]} icon={status === 'ready' ? 'check' : undefined} className={status === 'not-applicable' ? 'line-through decoration-slate-400' : undefined}>
      {DOCUMENT_STATUS_LABELS[status]}
    </Chip>
  )
}

export function DocumentRequirementChip({ requirement }: { requirement: DocumentRequirement }) {
  return <Chip tone={DOCUMENT_REQUIREMENT_TONES[requirement]}>{DOCUMENT_REQUIREMENT_LABELS[requirement]}</Chip>
}

/** "Expires 3 March 2027", "Expires soon: …" (within 90 days) or "Expired 3 March 2026"; nothing without a date. */
export function ExpiryChip({ doc, today }: { doc: Pick<DocumentFields, 'expiryDate' | 'status'>; today: string }) {
  const state = expiryState(doc, today)
  if (state === 'none' || doc.expiryDate === null) return null
  const date = dayLabel(doc.expiryDate)
  // A document marked Not applicable is not chased about its date.
  const quiet = doc.status === 'not-applicable'
  if (state === 'expired')
    return (
      <Chip tone={quiet ? 'slate' : 'rose'} icon="alert">
        {`Expired ${date}`}
      </Chip>
    )
  if (state === 'soon')
    return (
      <Chip tone={quiet ? 'slate' : 'amber'} icon="clock">
        {`Expires soon: ${date}`}
      </Chip>
    )
  return (
    <Chip tone="sky" icon="calendar">
      {`Expires ${date}`}
    </Chip>
  )
}

/** The chips of a document: what kind it is, where it stands, its steps, its expiry, and anything to look at. */
export function DocumentChips({ doc, flags, today }: { doc: DocumentFields & { archivedAt: number | null }; flags: DocumentFlags; today: string }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <DocumentRequirementChip requirement={doc.requirement} />
      <DocumentStatusChip status={doc.status} />
      {doc.needsReview && (
        <Chip tone="amber" icon="alert">
          Needs review
        </Chip>
      )}
      {flags.changed && (
        <Chip tone="violet" icon="refresh">
          Changed in the Document Guide
        </Chip>
      )}
      {flags.removed && (
        <Chip tone="slate" icon="minusCircle">
          No longer in the Document Guide
        </Chip>
      )}
      {flags.noLongerApplies && doc.status !== 'not-applicable' && !doc.needsReview && (
        <Chip tone="amber" icon="alert">
          May not apply to you
        </Chip>
      )}
      {doc.archivedAt !== null && (
        <Chip tone="slate" icon="archive">
          Archived
        </Chip>
      )}
      {STEPS.map(({ key, short }) => {
        const value = doc[key]
        return value ? <Chip key={key} tone={STEP_TONES[value]}>{`${short}: ${STEP_STATUS_LABELS[value]}`}</Chip> : null
      })}
      <ExpiryChip doc={doc} today={today} />
    </span>
  )
}
