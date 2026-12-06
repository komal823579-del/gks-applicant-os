import { useId } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { RequirementBadge, StatusPill } from '../components/progress'
import { CheckedOn, CountryNoteCard, GksuBasisNotices, NotVerifiedNotice, RequirementItem, Sources, YearBadge } from '../components/trust'
import { Badge, Card, PageHeader, SectionTitle } from '../components/ui'
import { LAST_VERIFIED } from '../content/config'
import {
  DOCUMENT_GROUPS,
  DOCUMENT_GUIDE_SECTIONS,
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
        {!results && (
          <nav aria-label="On this page" className="mt-3">
            <ul className="flex flex-wrap gap-1.5">
              {[...DOCUMENT_GROUPS, ...DOCUMENT_GUIDE_SECTIONS].map((s) => (
                <li key={s.id}>
                  <Link
                    to={{ hash: `#${s.id}` }}
                    className="inline-flex min-h-9 items-center rounded-full bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200"
                  >
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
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
        DOCUMENT_GROUPS.map((g) => (
          <Card key={g.id}>
            <SectionTitle id={g.id} className="mb-1">
              {g.title}
            </SectionTitle>
            <p className="text-sm text-slate-600">{g.intro}</p>
            <ul className="mt-2 divide-y divide-slate-100">
              {GKSU_2027_DOCUMENTS.filter((d) => d.group === g.id).map((d) => (
                <DocumentRow key={d.id} doc={d} status={statuses[d.id] ?? 'todo'} audience={audience} />
              ))}
            </ul>
          </Card>
        ))
      )}

      <Card>
        <SectionTitle id="authentication">How authentication works</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-slate-700">
          Certificates (No. 8–15) must be authenticated: with an apostille in countries that are part of the Apostille Convention, or with consular confirmation by a
          Korean embassy otherwise. Who issues the apostille depends on the country that issued the document.
        </p>
        <ul className="space-y-4">
          {AUTHENTICATION_RULES.map((r) => (
            <li key={r.id}>
              <RequirementItem requirement={r} yearLabel={YEAR} />
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle id="before-you-submit">Before you submit</SectionTitle>
        <ul className="space-y-4">
          {SUBMISSION_RULES.map((r) => (
            <li key={r.id}>
              <RequirementItem requirement={r} yearLabel={YEAR} />
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle id="india">India only</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-slate-700">
          These notes hold only for documents issued in India and for applicants in India. Other countries have their own procedures and offices.
        </p>
        <div className="space-y-3">
          <CountryNoteCard note={INDIA_APOSTILLE} />
          <CountryNoteCard note={INDIA_COPIES} />
          <CountryNoteCard note={INDIA_SCHOOL_RECORDS} />
          <CountryNoteCard note={INDIA_ORIGINALS} />
        </div>
      </Card>

      <Card>
        <SectionTitle id="visa">Visa documents</SectionTitle>
        <NotVerifiedNotice title="Not in the guideline">
          The visa type, the full list of visa documents and the fees for GKS scholars are not in the 2027 guideline. Follow what NIIED and the Korean embassy tell
          selected scholars.
        </NotVerifiedNotice>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">
          The guideline does say that scholars may need an authenticated graduation certificate for the visa, which is one reason it recommends bringing several (see{' '}
          <Link to="/documents/extra-graduation-copies" className="font-medium text-brand-700 underline underline-offset-2">
            Extra apostilled graduation certificates
          </Link>
          ), and that a provisional certificate alone may not be enough for a study visa.
        </p>
        <Sources ids={['S1', 'S5']} />
      </Card>

      <NextStep to="/checklist" label="Open the Master Checklist" description="Mark each step as you go, with the documents linked." />
    </div>
  )
}
