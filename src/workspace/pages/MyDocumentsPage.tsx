import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { useNow } from '../../pwa/usePwa'
import type { StoredDocument } from '../data/documentRepository'
import { useDocuments, type DocumentActions } from '../data/useDocuments'
import { profileFields, PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import { chooseSet, getDocumentSet } from '../domain/documentSets'
import type { ProfileFields } from '../domain/profile'
import { localToday } from '../domain/roadmapTemplate'
import { LeaveGuard } from '../ui/LeaveGuard'
import { AddFromGuideCard, AddOwnDocumentCard } from './documents/AddDocumentCards'
import { ArchivedDocuments, DocumentsSummary, DocumentViews } from './documents/DocumentList'
import { StartingListCard } from './documents/StartingListCard'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * My documents (PRD §10, §19.5; docs/phase-2/stage-4-plan.md D43, D47–D50): the documents the person prepares, from
 * the Document Guide and their own, with status, dates, translation and authentication. Metadata only: nothing is
 * uploaded (PRD §10.1). Counts only, never a score or a percentage of readiness (PRD §20.3).
 */
export function MyDocumentsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My documents" intro="Track each document: status, dates, translation and apostille." />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <DocumentsBody uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}

/** Reads the profile and the documents, then shows them; or says why it can't. */
function DocumentsBody({ uid }: { uid: string }) {
  const profileRecord = useProfileRecord(uid)
  const { load, reload, actions } = useDocuments(uid)
  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  const loading = profileRecord.load.state === 'loading' || load.state === 'loading'
  useEffect(() => {
    if (!retried.current || loading) return
    retried.current = false
    region.current?.focus()
  }, [loading])
  const retry = () => {
    retried.current = true
    if (profileRecord.load.state === 'error') profileRecord.reload()
    if (load.state === 'error') reload()
  }

  const profile = useMemo(() => (profileRecord.load.state === 'loaded' ? profileFields(profileRecord.load.profile) : null), [profileRecord.load])
  const error = profileRecord.load.state === 'error' ? profileRecord.load.message : load.state === 'error' ? load.message : null

  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none">
      {error ? (
        <Card className="space-y-3">
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {error}
          </p>
          <Button onClick={retry} className="w-full sm:w-auto">
            Try again
          </Button>
        </Card>
      ) : loading ? (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your documents…
          </p>
        </Card>
      ) : profileRecord.load.state === 'missing' ? (
        <Card className="space-y-3">
          <p role="status" className="text-slate-700">
            {PROFILE_MESSAGES.noProfile}
          </p>
          <ButtonLink to="/account" className="w-full sm:w-auto">
            Go to the account page
          </ButtonLink>
        </Card>
      ) : (
        profile && load.state === 'loaded' && <Documents profile={profile} documents={load.records} actions={actions} />
      )}
    </div>
  )
}

function Documents({ profile, documents, actions }: { profile: ProfileFields; documents: readonly StoredDocument[]; actions: DocumentActions }) {
  const today = localToday(useNow())
  const choice = chooseSet(profile)
  const set = choice.kind === 'set' ? choice.set : getDocumentSet(documents.find((d) => d.setId !== null)?.setId ?? null)
  // The starting list shows until a document from the Document Guide (of the profile's set, if one fits) is tracked.
  const hasGuideDocuments = documents.some((d) => d.origin === 'guide' && (choice.kind !== 'set' || d.setId === choice.set.id))
  const [added, setAdded] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const onDirty = useCallback((dirty: boolean) => setAdding(dirty), [])
  // A notice handed over by another page (e.g. "Document deleted." from a document page).
  const location = useLocation()
  const handed = typeof location.state === 'object' && location.state && 'notice' in location.state ? String(location.state.notice) : null
  // Once the starting list is added, its button is gone: focus goes to the list's heading.
  useEffect(() => {
    if (added) document.getElementById('documents-heading')?.focus()
  }, [added])

  const notice = (text: string | null) =>
    text && (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
        <Icon name="checkCircle" className="h-4 w-4 shrink-0" />
        {text}
      </p>
    )

  return (
    <>
      {notice(handed)}
      {!hasGuideDocuments && (
        <StartingListCard
          profile={profile}
          actions={actions}
          onAdded={(count) => setAdded(count === 0 ? 'These documents were in your list already.' : count === 1 ? '1 document added to your list.' : `${count} documents added to your list.`)}
        />
      )}
      {documents.length > 0 && (
        <>
          <DocumentsSummary documents={documents} profile={profile} today={today} set={set} notice={notice(added)} />
          <DocumentViews documents={documents} profile={profile} set={set} today={today} />
        </>
      )}
      {choice.kind === 'set' && hasGuideDocuments && <AddFromGuideCard set={choice.set} documents={documents} profile={profile} actions={actions} />}
      <AddOwnDocumentCard actions={actions} onDirty={onDirty} />
      <ArchivedDocuments documents={documents} actions={actions} />
      <LeaveGuard active={adding} />
    </>
  )
}
