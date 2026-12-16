import { useId } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { RequirementBadge, StatusPill } from '../components/progress'
import { CheckedOn, CountryNoteCard, NotVerifiedNotice, RequirementItem, Sources, YearBadge } from '../components/trust'
import { GksuBasisNotices } from '../components/notices'
import { Fold } from '../components/fold'
import { plural } from '../components/foldCounts'
import { Badge, Card, PageHeader } from '../components/ui'
import { LAST_VERIFIED } from '../content/config'
import {
  DOCUMENT_GROUPS,
  GKSU_2027_DOCUMENTS,
  INDIA_APOSTILLE,
  INDIA_COPIES,
  INDIA_ORIGINALS,
  INDIA_SCHOOL_RECORDS,
} from '../content/gksu-2027/documents'
import { GKSU_2027_REQUIREMENTS } from '../content/gksu-2027/requirements'
import type { DocumentGuideEntry } from '../content/model'
import { audienceLabels, audienceOf, requirementFor, type Audience } from '../domain/checklist'
import { useProfile, useStatuses } from '../storage/hooks'
import type { ProgressStatus } from '../storage/schema'

const YEAR = '2027 GKS-U'

function requirements(ids: string[]) {
  return ids.map((id) => {
    const r = GKSU_2027_REQUIREMENTS.find((x) => x.id === id)
    if (!r) throw new Error(`Unknown requirement ${id}`)
    return r
  })
}

const AUTHENTICATION_RULES = requirements(['U-D13', 'U-D14', 'U-D19', 'U-D18', 'U-D15'])
const SUBMISSION_RULES = requirements(['U-A04', 'U-A05', 'U-A06', 'U-D16'])

/** Text a search can match: the fields a user would look for. */
function haystack(d: DocumentGuideEntry): string {
  return [d.name, d.number ? `no. ${d.number} no ${d.number}` : '', d.purpose, d.who, d.issuer, d.condition ?? '', d.authentication, d.language, d.originalOrCopy]
    .join(' ')
    .toLowerCase()
}

function DocumentRow({ doc, status, audience }: { doc: DocumentGuideEntry; status: ProgressStatus; audience: Audience }) {
  return (
    <li>
      <Link to={`/documents/${doc.id}`} className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-3 hover:bg-slate-50">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-sm font-semibold text-brand-800" aria-hidden="true">
          {doc.number ?? <Icon name="doc" className="h-5 w-5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-slate-900">{doc.name}</span>
          <span className="mt-1 flex flex-wrap gap-1">
            <RequirementBadge requirement={requirementFor(doc, audience)} />
            {audienceLabels(doc.appliesTo).map((l) => (
              <Badge key={l}>{l}</Badge>
            ))}
            <StatusPill status={status} />
          </span>
        </span>
        <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-400" />
      </Link>
    </li>
  )
}

export function DocumentsPage() {
  const [profile] = useProfile()
  const [statuses] = useStatuses('documents')
  const [params, setParams] = useSearchParams()
  const searchId = useId()
  const audience = audienceOf(profile)
  const query = params.get('q') ?? ''
  const q = query.trim().toLowerCase()
  const results = q ? GKSU_2027_DOCUMENTS.filter((d) => haystack(d).includes(q)) : null
  const done = GKSU_2027_DOCUMENTS.filter((d) => statuses[d.id] === 'done').length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Guide"
        intro="Every document on the guideline’s Application Checklist (No. 1–18), the supporting papers some applicants need, and the documents asked for after selection. Open one to see its purpose, who issues it, original or copy, translation, authentication and common mistakes."
        meta={
          <>
            <YearBadge label={YEAR} />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />

      <GksuBasisNotices program={profile.program} subject="guide" />

      <Card>
        <label htmlFor={searchId} className="text-sm font-semibold text-slate-900">
          Search documents
        </label>
        <div className="relative mt-2">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
            placeholder="Transcript, apostille, Form 4…"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
        </div>
        <p className="mt-2 text-sm text-slate-600">
          {done} of {GKSU_2027_DOCUMENTS.length} documents marked done. Mark a document on its page; the{' '}
          <Link to="/checklist" className="font-medium text-brand-700 underline underline-offset-2">
            Master Checklist
          </Link>{' '}
          has the steps around them.
        </p>
      </Card>

      {results ? (
        <Card>
          <h2 className="text-lg font-semibold text-slate-900" aria-live="polite">
            {results.length === 0 ? `No document matches “${query.trim()}”` : `${results.length} ${results.length === 1 ? 'document matches' : 'documents match'} “${query.trim()}”`}
          </h2>
          {results.length > 0 && (
            <ul className="mt-2 divide-y divide-slate-100">
              {results.map((d) => (
                <DocumentRow key={d.id} doc={d} status={statuses[d.id] ?? 'todo'} audience={audience} />
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {DOCUMENT_GROUPS.map((g) => {
            const docs = GKSU_2027_DOCUMENTS.filter((d) => d.group === g.id)
            const marked = docs.filter((d) => statuses[d.id] === 'done').length
            return (
              <Fold key={g.id} id={g.id} icon="doc" title={g.title} hint={g.intro} counts={[{ label: plural(docs.length, 'document'), tone: 'official' }, { label: marked ? `${marked} done` : '', tone: 'advice' }]}>
                <ul className="divide-y divide-slate-100">
                  {docs.map((d) => (
                    <DocumentRow key={d.id} doc={d} status={statuses[d.id] ?? 'todo'} audience={audience} />
                  ))}
                </ul>
              </Fold>
            )
          })}
        </div>
      )}

      <div className="space-y-3">
        <Fold id="authentication" icon="shield" title="How authentication works" hint="Apostille or consular confirmation for certificates No. 8–15." counts={[{ label: plural(AUTHENTICATION_RULES.length, 'official point'), tone: 'official' }]}>
          <p className="text-sm leading-relaxed text-slate-700">
            Certificates (No. 8–15) must be authenticated: with an apostille in countries that are part of the Apostille Convention, or with consular confirmation by
            a Korean embassy otherwise. Who issues the apostille depends on the country that issued the document.
          </p>
          <ul className="space-y-4">
            {AUTHENTICATION_RULES.map((r) => (
              <li key={r.id}>
                <RequirementItem requirement={r} yearLabel={YEAR} />
              </li>
            ))}
          </ul>
        </Fold>

        <Fold id="before-you-submit" icon="checkCircle" title="Before you submit" counts={[{ label: plural(SUBMISSION_RULES.length, 'official point'), tone: 'official' }]}>
          <ul className="space-y-4">
            {SUBMISSION_RULES.map((r) => (
              <li key={r.id}>
                <RequirementItem requirement={r} yearLabel={YEAR} />
              </li>
            ))}
          </ul>
        </Fold>

        <Fold id="india" icon="map" title="India only" hint="Apostilles, copies, school records and originals for documents from India." counts={[{ label: '4 notes', tone: 'official' }]}>
          <p className="text-sm leading-relaxed text-slate-700">
            These notes hold only for documents issued in India and for applicants in India. Other countries have their own procedures and offices.
          </p>
          <CountryNoteCard note={INDIA_APOSTILLE} />
          <CountryNoteCard note={INDIA_COPIES} />
          <CountryNoteCard note={INDIA_SCHOOL_RECORDS} />
          <CountryNoteCard note={INDIA_ORIGINALS} />
        </Fold>

        <Fold id="visa" icon="plane" title="Visa documents" counts={[{ label: 'Not verified', tone: 'warn' }]}>
          <NotVerifiedNotice title="Not in the guideline">
            The visa type, the full list of visa documents and the fees for GKS scholars are not in the 2027 guideline. Follow what NIIED and the Korean embassy tell
            selected scholars.
          </NotVerifiedNotice>
          <p className="text-sm leading-relaxed text-slate-700">
            The guideline does say that scholars may need an authenticated graduation certificate for the visa, which is one reason it recommends bringing several
            (see{' '}
            <Link to="/documents/extra-graduation-copies" className="font-medium text-brand-700 underline underline-offset-2">
              Extra apostilled graduation certificates
            </Link>
            ), and that a provisional certificate alone may not be enough for a study visa.
          </p>
          <Sources ids={['S1', 'S5']} />
        </Fold>
      </div>

      <NextStep to="/checklist" label="Open the Master Checklist" description="Mark each step as you go, with the documents linked." />
    </div>
  )
}
