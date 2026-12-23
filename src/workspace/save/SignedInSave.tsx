import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { startSession } from '../auth/actions'
import { MESSAGES } from '../auth/messages'
import { useSession } from '../auth/useSession'
import { findEntry, useSavedList } from '../data/savedStore'
import { targetId } from '../domain/savedView'
import { saveContext, type SaveToggleProps } from './context'
import { SaveButton, SaveLayout, SignInPrompt } from './parts'

/**
 * The Save button on a device marked as signed in: starts the session, reads the person's saved entries, and shows
 * "Save" or "Saved" (PRD §19.2). Loaded on demand by SaveToggle, so devices where nobody is signed in never download
 * it. If the session turns out to be signed out or not verified, it shows the sign-in panel instead.
 */
export function SignedInSave(props: SaveToggleProps) {
  const state = useSession()
  useEffect(() => {
    startSession()
  }, [])
  const context = saveContext(props.target, props.name)

  switch (state.status) {
    case 'loading':
    case 'setting-up':
      return (
        <SaveLayout align={props.align} className={props.className}>
          <SaveButton pressed={false} busy context={context} />
        </SaveLayout>
      )
    case 'signed-out':
    case 'unverified':
      return <SignInPrompt {...props} />
    case 'unavailable':
      return (
        <SaveLayout align={props.align} className={props.className}>
          <p role="status" className="text-sm text-slate-600">
            {MESSAGES.unavailable}
          </p>
        </SaveLayout>
      )
    case 'setup-failed':
      return (
        <SaveLayout align={props.align} className={props.className}>
          <p role="status" className="text-sm text-slate-700">
            {state.setupMessage ?? MESSAGES.setupFailed}{' '}
            <Link to="/account" className="font-medium text-brand-700 underline underline-offset-2">
              Go to the account page
            </Link>
          </p>
        </SaveLayout>
      )
    case 'ready':
      return state.user ? <ReadySave key={state.user.uid} uid={state.user.uid} context={context} {...props} /> : null
  }
}

type Notice = { tone: 'saved' } | { tone: 'error'; text: string }

/** "Save" saves at once; "Saved" never removes on a tap: it points to My universities, where removing lives. */
function ReadySave({ uid, context, target, align, className }: SaveToggleProps & { uid: string; context: string | undefined }) {
  const { load, save } = useSavedList(uid)
  const saved = findEntry(load, target.kind, targetId(target)) !== undefined
  const [saving, setSaving] = useState(false)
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

  const onClick = async () => {
    if (saving) return
    if (saved) {
      setNotice({ tone: 'saved' })
      setFocusLink((n) => n + 1)
      return
    }
    setSaving(true)
    setNotice(null)
    const result = await save(target)
    if (!mounted.current) return
    setSaving(false)
    setNotice(result.ok ? { tone: 'saved' } : { tone: 'error', text: result.message })
  }

  return (
    <SaveLayout align={align} className={className}>
      <SaveButton pressed={saved} busy={saving || load.state === 'loading'} saving={saving} context={context} onClick={() => void onClick()} />
      <p role="status" className={notice?.tone === 'saved' ? 'w-full rounded-xl bg-emerald-50 px-3 py-2 text-left text-sm text-emerald-900 ring-1 ring-inset ring-emerald-200' : 'sr-only'}>
        {notice?.tone === 'saved' && (
          <>
            <Icon name="checkCircle" className="mr-1.5 inline h-4 w-4 align-[-3px]" />
            Saved to My universities.{' '}
            <Link ref={link} to="/workspace/universities" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-2">
              Open My universities
            </Link>
          </>
        )}
      </p>
      {notice?.tone === 'error' && (
        <p role="alert" className="w-full rounded-xl bg-rose-50 px-3 py-2 text-left text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {notice.text}
        </p>
      )}
    </SaveLayout>
  )
}
