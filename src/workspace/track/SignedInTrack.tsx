import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { startSession } from '../auth/actions'
import { MESSAGES } from '../auth/messages'
import { useSession } from '../auth/useSession'
import { useDocuments } from '../data/useDocuments'
import { profileFields, PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { guideDocumentId } from '../domain/documents'
import { chooseSet, GKSU_2027_DOCUMENT_SET, planEntry } from '../domain/documentSets'
import { PROGRAMME_SHORT } from '../domain/officialDates'
import type { TrackToggleProps } from './context'
import { SignInPrompt, TrackButton, TrackLayout } from './parts'

/**
 * The Track button on a device marked as signed in: starts the session, reads the person's documents and profile, and
 * shows "Track" or "Tracked" (D61). Loaded on demand by TrackToggle, so devices where nobody is signed in never
 * download it. If the session turns out to be signed out or not verified, it shows the sign-in panel instead.
 */
export function SignedInTrack(props: TrackToggleProps) {
  const state = useSession()
  useEffect(() => {
    startSession()
  }, [])

  switch (state.status) {
    case 'loading':
    case 'setting-up':
      return (
        <TrackLayout className={props.className}>
          <TrackButton pressed={false} busy />
        </TrackLayout>
      )
    case 'signed-out':
    case 'unverified':
      return <SignInPrompt {...props} />
    case 'unavailable':
      return (
        <TrackLayout className={props.className}>
          <p role="status" className="text-sm text-slate-600">
            {MESSAGES.unavailable}
          </p>
        </TrackLayout>
      )
    case 'setup-failed':
      return (
        <TrackLayout className={props.className}>
          <p role="status" className="text-sm text-slate-700">
            {state.setupMessage ?? MESSAGES.setupFailed}{' '}
            <Link to="/account" className="font-medium text-brand-700 underline underline-offset-2">
              Go to the account page
            </Link>
          </p>
        </TrackLayout>
      )
    case 'ready':
      return state.user ? <ReadyTrack key={state.user.uid} uid={state.user.uid} {...props} /> : null
  }
}

/** The public Document Guide's set: the guide these pages show. */
const GUIDE_SET = GKSU_2027_DOCUMENT_SET

const LINK = 'inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-2'

type Notice =
  | { tone: 'tracked'; text: string }
  | { tone: 'error'; text: string }
  /** The profile doesn't name this guide's programme and year: why, and the way to My profile (or the account page). */
  | { tone: 'profile'; text: string; to: string; link: string }

/** "Track" adds the document at once (Not started); "Tracked" never removes on a tap: it points to My documents. */
function ReadyTrack({ uid, guideId, className }: TrackToggleProps & { uid: string }) {
  const { load, reload, actions } = useDocuments(uid)
  const profileRecord = useProfileRecord(uid)
  const profile = useMemo(() => (profileRecord.load.state === 'loaded' ? profileFields(profileRecord.load.profile) : null), [profileRecord.load])
  const id = guideDocumentId(GUIDE_SET.id, guideId)
  const tracked = load.state === 'loaded' && load.records.some((d) => d.id === id)
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [focusLink, setFocusLink] = useState(0)
  const link = useRef<HTMLAnchorElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (focusLink > 0) link.current?.focus()
  }, [focusLink])

  const loading = load.state === 'loading' || profileRecord.load.state === 'loading'
  const loadError = load.state === 'error' ? load.message : profileRecord.load.state === 'error' ? profileRecord.load.message : null

  const onClick = async () => {
    // While reading, or when the read failed (its message and "Try again" show), nothing can be known yet.
    if (adding || loading || loadError) return
    if (tracked) {
      setNotice({ tone: 'tracked', text: 'In My documents.' })
      setFocusLink((n) => n + 1)
      return
    }
    if (profileRecord.load.state === 'missing') {
      setNotice({ tone: 'profile', text: PROFILE_MESSAGES.noProfile, to: '/account', link: 'Go to the account page' })
      return
    }
    if (!profile) return
    const choice = chooseSet(profile)
    if (choice.kind === 'needs-profile') {
      setNotice({ tone: 'profile', text: 'Tracking needs your programme and GKS year.', to: '/workspace/profile', link: 'Add them in My profile' })
      return
    }
    const plan = choice.kind === 'no-set' ? `${choice.year} ${PROGRAMME_SHORT[choice.programme]}` : `${choice.set.applicationYear} ${PROGRAMME_SHORT[choice.set.programme]}`
    if (choice.kind !== 'set' || choice.set.id !== GUIDE_SET.id) {
      setNotice({ tone: 'profile', text: `This Document Guide is for 2027 GKS-U. Your profile says ${plan}.`, to: '/workspace/profile', link: 'Open My profile' })
      return
    }
    const entry = choice.set.entries.find((e) => e.id === guideId)
    if (!entry) {
      setNotice({ tone: 'error', text: 'This document can’t be tracked.' })
      return
    }
    const planned = planEntry(choice.set, entry, profile)
    setAdding(true)
    setNotice(null)
    const result = await actions.addDocuments([{ id: planned.id, fields: planned.fields }])
    if (!mounted.current) return
    setAdding(false)
    setNotice(result.ok ? { tone: 'tracked', text: 'Added to My documents.' } : { tone: 'error', text: result.message })
  }

  return (
    <TrackLayout className={className}>
      <TrackButton pressed={tracked} busy={adding || loading} adding={adding} onClick={() => void onClick()} />
      <p role="status" className={notice?.tone === 'tracked' ? 'w-full rounded-xl bg-emerald-50 px-3 py-2 text-left text-sm text-emerald-900 ring-1 ring-inset ring-emerald-200' : 'sr-only'}>
        {notice?.tone === 'tracked' && (
          <>
            <Icon name="checkCircle" className="mr-1.5 inline h-4 w-4 align-[-3px]" />
            {notice.text}{' '}
            <Link ref={link} to={`/workspace/documents/${id}`} className={LINK}>
              Open in My documents
            </Link>
          </>
        )}
      </p>
      {notice?.tone === 'profile' && (
        <p role="alert" className="w-full rounded-xl bg-amber-50 px-3 py-2 text-left text-sm text-amber-950 ring-1 ring-inset ring-amber-200">
          {notice.text}{' '}
          <Link to={notice.to} className={LINK}>
            {notice.link}
          </Link>
        </p>
      )}
      {notice?.tone === 'error' && (
        <p role="alert" className="w-full rounded-xl bg-rose-50 px-3 py-2 text-left text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {notice.text}
        </p>
      )}
      {loadError && !notice && (
        <div role="alert" className="flex w-full flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-left text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          <span className="min-w-0 flex-1">{loadError}</span>
          <button
            type="button"
            onClick={() => {
              if (load.state === 'error') reload()
              if (profileRecord.load.state === 'error') profileRecord.reload()
            }}
            className="min-h-11 rounded-lg px-2 font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}
    </TrackLayout>
  )
}
