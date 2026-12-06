import { Link } from 'react-router'
import { CycleNotice } from '../components/CycleNotice'
import { FactList, SourceChips, VerifyBadge } from '../components/Facts'
import { Badge, Card, PageHeader, ProgressBar, SectionTitle, Segmented } from '../components/ui'
import { cx } from '../components/cx'
import { CURRENT_CYCLE_BY_PROGRAM, PROGRAM_LABELS } from '../content/cycles'
import { DOCUMENT_GROUP_LABELS, DOCUMENT_RULES } from '../content/documents'
import type { DocumentItem } from '../content/types'
import { DOC_STATUS_LABELS, documentProgress, documentsFor, nextDocStatus, percent, type DocStatus } from '../domain/progress'
import { useDocuments, useProfile } from '../../storage/hooks'

const STATUS_STYLE: Record<DocStatus, string> = {
  todo: 'bg-white text-slate-700 ring-slate-300',
  'in-progress': 'bg-amber-50 text-amber-900 ring-amber-300',
  done: 'bg-emerald-600 text-white ring-emerald-600',
  na: 'bg-slate-100 text-slate-500 ring-slate-200',
}

function DocRow({ doc, status, onChange }: { doc: DocumentItem; status: DocStatus; onChange: (s: DocStatus) => void }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={cx('font-medium text-slate-900', (status === 'done' || status === 'na') && 'text-slate-500')}>
            {doc.form && <span className="mr-1.5 text-sm font-semibold text-brand-700">{doc.form}</span>}
            {doc.name}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {doc.requirement === 'required' && <Badge tone="brand">Required</Badge>}
            {doc.requirement === 'optional' && <Badge>Optional</Badge>}
            {doc.requirement === 'conditional' && <Badge tone="neutral">If it applies</Badge>}
            {doc.apostille && <Badge tone="warn">Apostille / consular confirmation</Badge>}
          </div>
          {doc.condition && <p className="mt-1 text-sm text-slate-600">{doc.condition}</p>}
          {doc.notes.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-slate-600">
              {doc.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <VerifyBadge verification={doc.verification} />
            <SourceChips ids={doc.sourceIds} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onChange(nextDocStatus(status, doc.requirement))}
          className={cx('min-h-10 w-28 shrink-0 rounded-xl px-2 text-xs font-semibold ring-1 ring-inset transition', STATUS_STYLE[status])}
          aria-label={`${doc.name}: ${DOC_STATUS_LABELS[status]}. Tap to change status.`}
        >
          {DOC_STATUS_LABELS[status]}
        </button>
      </div>
    </li>
  )
}

export function DocumentsPage() {
  const [profile, setProfile] = useProfile()
  const [statuses, setStatus] = useDocuments()

  if (!profile.program) {
    return (
      <div className="space-y-5">
        <PageHeader title="Document checklist" />
        <Card>
          <p className="text-slate-700">Choose your program first so the checklist matches your application.</p>
          <Link to="/" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-700 hover:underline">
            Choose program
          </Link>
        </Card>
      </div>
    )
  }

  const program = profile.program
  const cycle = CURRENT_CYCLE_BY_PROGRAM[program]
  const levels = cycle.levels.filter((l) => program === 'gks-u' || l.id !== 'research')
  const docs = documentsFor(program, profile.levelId, profile.track)
  const progress = documentProgress(docs, statuses)
  const groups = (['form', 'certificate', 'optional'] as const).map((g) => ({ id: g, docs: docs.filter((d) => d.group === g) }))

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document checklist"
        intro={`${PROGRAM_LABELS[program].long}. Tap a status button to move a document from To do → In progress → Ready.`}
      />
      <CycleNotice cycle={cycle} />

      <Card>
        <p className="mb-2 text-sm font-medium text-slate-700">Your level</p>
        <Segmented<string>
          label="Degree level"
          value={profile.levelId ?? ''}
          onChange={(v) => setProfile({ levelId: v })}
          options={levels.map((l) => ({ value: l.id, label: l.label }))}
        />
        {!profile.levelId && <p className="mt-2 text-sm text-amber-800">Choose your level to see level-specific documents.</p>}
        {program === 'gks-g' && (
          <p className="mt-2 text-sm text-slate-500">Research program applicants: Forms 4 and 6 apply; follow the guideline’s research-program checklist.</p>
        )}
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-medium text-slate-700">Required documents ready</span>
            <span className="text-slate-500">
              {progress.requiredDone} of {progress.requiredTotal}
              {progress.inProgress > 0 && ` · ${progress.inProgress} in progress`}
            </span>
          </div>
          <ProgressBar value={percent(progress.requiredDone, progress.requiredTotal)} label="Required documents ready" />
        </div>
      </Card>

      <Card>
        <SectionTitle>Rules for every document</SectionTitle>
        <FactList facts={DOCUMENT_RULES[program]} />
      </Card>

      {groups.map((g) => (
        <Card key={g.id}>
          <SectionTitle>{DOCUMENT_GROUP_LABELS[g.id]}</SectionTitle>
          <ul className="divide-y divide-slate-100">
            {g.docs.map((d) => (
              <DocRow key={d.id} doc={d} status={statuses[d.id] ?? 'todo'} onChange={(s) => setStatus(d.id, s)} />
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}
