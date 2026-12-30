import { lazy, Suspense } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../components/Icon'
import { RequirementBadge, StatusControl } from '../components/progress'
import { BlockLabel, CheckedOn, CountryNoteCard, RequirementItem, Sources, TrustBadge, VerificationBadge, YearBadge } from '../components/trust'
import { Badge, ButtonLink, Callout, Card, KeyValue, PageHeader, SectionTitle } from '../components/ui'
import { LAST_VERIFIED } from '../content/config'
import { GKSU_2027_CHECKLIST } from '../content/gksu-2027/checklist'
import { DOCUMENT_GROUPS, GKSU_2027_DOCUMENTS, getDocument } from '../content/gksu-2027/documents'
import { GKSU_2027_REQUIREMENTS } from '../content/gksu-2027/requirements'
import type { DocumentGuideEntry, TrackId } from '../content/model'
import { audienceLabels, audienceOf, requirementFor, type Audience } from '../domain/checklist'
import { useProfile, useStatuses } from '../storage/hooks'
import { LanguageFlag } from '../components/LanguageFlag'

// Track in My documents (Phase 2, docs/phase-2/stage-4-plan.md D61): only in builds with accounts. The test is written
// out here on import.meta.env, as in src/app/routes.tsx (see the comment there), so a build without the settings drops
// the import() and has no account code.
const TrackToggle =
  import.meta.env.VITE_FIREBASE_API_KEY?.trim() &&
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() &&
  import.meta.env.VITE_FIREBASE_APP_ID?.trim()
    ? lazy(() => import('../workspace/track/TrackToggle').then((m) => ({ default: m.TrackToggle })))
    : null

const TRACK_TITLES: Record<TrackId, string> = { embassy: 'Embassy Track', university: 'University Track' }

function trackText(doc: DocumentGuideEntry): string {
  const tracks = doc.appliesTo?.tracks
  if (tracks?.length === 1) return `${TRACK_TITLES[tracks[0]]} only.`
  return doc.byTrack ? 'Both tracks; how it is handled differs (see below).' : 'Both tracks.'
}

function ByTrack({ byTrack, audience }: { byTrack: Record<TrackId, string>; audience: Audience }) {
  const order: TrackId[] = audience.track === 'university' ? ['university', 'embassy'] : ['embassy', 'university']
  return (
    <Card>
      <SectionTitle>On each track</SectionTitle>
      <BlockLabel trust="official" />
      <div className="space-y-3">
        {order.map((t) => (
          <div key={t} className="rounded-xl bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-slate-900">{TRACK_TITLES[t]}</h3>
              {audience.track === t && <Badge tone="brand">Your track</Badge>}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{byTrack[t]}</p>
          </div>
        ))}
      </div>
    </Card>
  )
}

function NotFound() {
  return (
    <div className="space-y-5">
      <PageHeader title="Document not found" back={{ to: '/documents', label: 'Document Guide' }} />
      <Card>
        <p className="text-sm text-slate-700">This document is not in the guide. It may have been renamed or removed when the content was updated.</p>
        <div className="mt-3">
          <ButtonLink to="/documents">Open the Document Guide</ButtonLink>
        </div>
      </Card>
    </div>
  )
}

export function DocumentPage() {
  const { docId } = useParams()
  const doc = docId ? getDocument(docId) : undefined
  const [profile] = useProfile()
  const [statuses, setStatus] = useStatuses('documents')
  if (!doc) return <NotFound />

  const audience = audienceOf(profile)
  const requirement = requirementFor(doc, audience)
  const group = DOCUMENT_GROUPS.find((g) => g.id === doc.group)
  const index = GKSU_2027_DOCUMENTS.indexOf(doc)
  const prev = GKSU_2027_DOCUMENTS[index - 1]
  const next = GKSU_2027_DOCUMENTS[index + 1]
  const related = GKSU_2027_CHECKLIST.filter((i) => i.documentId === doc.id)
  const rules = GKSU_2027_REQUIREMENTS.filter((r) => doc.requirementIds.includes(r.id))
  const notes = doc.countryNotes ?? []
  const otherCountry = audience.country === 'other'

  return (
    <div className="space-y-5">
      <PageHeader
        title={doc.name}
        back={{ to: '/documents', label: 'Document Guide' }}
        meta={
          <>
            <YearBadge label="2027 GKS-U" />
            <VerificationBadge verification={doc.verification} />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />
      {TrackToggle && (
        <Suspense fallback={null}>
          <TrackToggle guideId={doc.id} className="-mt-2" />
        </Suspense>
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-1">
          <RequirementBadge requirement={requirement} />
          {audienceLabels(doc.appliesTo).map((l) => (
            <Badge key={l}>{l}</Badge>
          ))}
          {group && <Badge>{group.title}</Badge>}
        </div>
        {doc.condition && (
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            <span className="font-medium text-slate-900">When: </span>
            {doc.condition}
          </p>
        )}
        {requirement === 'not-applicable' ? (
          <p className="mt-2 text-sm text-slate-600">
            Not applicable to the choices you made in the{' '}
            <Link to="/checklist" className="font-medium text-brand-700 underline underline-offset-2">
              Master Checklist
            </Link>
            .
          </p>
        ) : (
          <>
            <StatusControl label={`Your status for ${doc.name}`} value={statuses[doc.id] ?? 'todo'} onChange={(s) => setStatus(doc.id, s)} />
            <p className="mt-2 text-xs text-slate-500">Saved on this device only. The app does not check your documents.</p>
          </>
        )}
      </Card>

      <Card>
        <SectionTitle>At a glance</SectionTitle>
        <BlockLabel trust="official" />
        <KeyValue
          rows={[
            { label: 'What it is for', value: doc.purpose },
            { label: 'Who needs it', value: doc.who },
            { label: 'Track', value: trackText(doc) },
            { label: 'Year', value: '2027 GKS-U guideline. The 2028 guideline is not published yet; check again when it is.' },
            { label: 'Original or copy', value: doc.originalOrCopy },
            { label: 'Language and translation', value: doc.language },
            { label: 'Authentication', value: doc.authentication },
            { label: 'Issued by', value: doc.issuer },
          ]}
        />
        <Sources ids={doc.sourceIds} />
      </Card>

      {doc.byTrack && <ByTrack byTrack={doc.byTrack} audience={audience} />}

      {doc.preparation.length > 0 && (
        <Card>
          <SectionTitle>How to prepare it</SectionTitle>
          <BlockLabel trust="official" />
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
            {doc.preparation.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <Sources ids={doc.sourceIds} />
        </Card>
      )}

      {doc.mistakes.length > 0 && (
        <Card>
          <SectionTitle>Common mistakes</SectionTitle>
          <p className="mb-2 text-sm text-slate-600">What the official documents warn against.</p>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-700">
            {doc.mistakes.map((m) => (
              <li key={m} className="flex gap-2">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {doc.tips && doc.tips.length > 0 && (
        <Card>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Our advice</h2>
            <TrustBadge trust="platform-guidance" />
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
            {doc.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Card>
      )}

      {doc.note && (
        <Callout tone="neutral" icon="info" title="Where the sources differ">
          {doc.note}
        </Callout>
      )}
      {doc.languageDifference && (
        <div>
          <LanguageFlag id={doc.languageDifference} />
        </div>
      )}

      {notes.length > 0 && (
        <Card>
          <SectionTitle>Country notes</SectionTitle>
          <p className="mb-3 text-sm text-slate-600">These hold only for the country named. Procedures differ in other countries.</p>
          {otherCountry ? (
            <details>
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-brand-700">Show notes for India ({notes.length})</summary>
              <div className="mt-2 space-y-3">
                {notes.map((n) => (
                  <CountryNoteCard key={n.title} note={n} />
                ))}
              </div>
            </details>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <CountryNoteCard key={n.title} note={n} />
              ))}
            </div>
          )}
        </Card>
      )}

      {rules.length > 0 && (
        <Card>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-lg font-semibold text-slate-900">Official rules behind this entry ({rules.length})</summary>
            <ul className="mt-3 space-y-4">
              {rules.map((r) => (
                <li key={r.id}>
                  <RequirementItem requirement={r} yearLabel="2027 GKS-U" />
                </li>
              ))}
            </ul>
          </details>
        </Card>
      )}

      {related.length > 0 && (
        <Card>
          <SectionTitle>In the Master Checklist</SectionTitle>
          <ul className="space-y-1">
            {related.map((i) => (
              <li key={i.id}>
                <Link to={`/checklist#item-${i.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 underline underline-offset-2">
                  <Icon name="clipboard" className="h-4 w-4 shrink-0" />
                  {i.title}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <nav aria-label="Other documents" className="grid gap-2 sm:grid-cols-2">
        {prev ? (
          <Link to={`/documents/${prev.id}`} className="flex min-h-14 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm hover:bg-slate-50">
            <Icon name="arrowLeft" className="h-4 w-4 shrink-0 text-slate-500" />
            <span className="min-w-0">
              <span className="block text-xs text-slate-500">Previous</span>
              <span className="block font-medium text-slate-900">{prev.name}</span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            to={`/documents/${next.id}`}
            className="flex min-h-14 items-center justify-end gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-right text-sm hover:bg-slate-50"
          >
            <span className="min-w-0">
              <span className="block text-xs text-slate-500">Next</span>
              <span className="block font-medium text-slate-900">{next.name}</span>
            </span>
            <Icon name="arrowRight" className="h-4 w-4 shrink-0 text-slate-500" />
          </Link>
        )}
      </nav>
    </div>
  )
}
