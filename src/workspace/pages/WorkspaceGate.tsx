import { Fragment, useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import type { IconName } from '../../components/Icon'
import { ButtonLink, Card } from '../../components/ui'
import { startSession } from '../auth/actions'
import { MESSAGES } from '../auth/messages'
import type { SessionUser } from '../auth/session'
import { useSession } from '../auth/useSession'
import { accountPath } from '../nextPath'
import { IconBadge } from '../ui/parts'
import type { ChipTone } from '../ui/tones'

/**
 * Shows a workspace page only to a signed-in, verified account whose record is set up (docs/phase-2/stage-2-plan.md
 * §3). Everyone else sees why an account is needed and the way to the account page (PRD §5.3 step 2). The page is
 * drawn afresh for each account (keyed by its ID), so nothing of one account stays on screen for the next.
 */
export function WorkspaceGate({ children }: { children: (user: SessionUser) => ReactNode }) {
  const state = useSession()
  // After signing in, come back to this page (the account page opens the dashboard when there is nothing to return to).
  const location = useLocation()
  const back = location.pathname === '/workspace' ? null : `${location.pathname}${location.search}`

  useEffect(() => {
    startSession()
  }, [])

  switch (state.status) {
    case 'loading':
      return <GateMessage title="Opening your workspace" text="One moment…" busy />
    case 'unavailable':
      return <GateMessage icon="alert" tone="slate" title="Accounts unavailable" text={MESSAGES.unavailable} />
    case 'signed-out':
      return (
        <GateMessage title="Sign in to open your workspace" text="Your workspace keeps your GKS plan in your account, so you see it on any device where you sign in. The guides stay open to everyone, without an account.">
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink to={accountPath(back)}>Sign in</ButtonLink>
            <ButtonLink to={accountPath(back, 'create')} variant="secondary">
              Create an account
            </ButtonLink>
          </div>
        </GateMessage>
      )
    case 'unverified':
      return (
        <GateMessage icon="mail" title="Verify your email first" text="Open the link we emailed you, then come back to the account page and tap “I’ve verified”.">
          <ButtonLink to="/account">Go to the account page</ButtonLink>
        </GateMessage>
      )
    case 'setting-up':
      return <GateMessage title="Setting up your account" text="One moment…" busy />
    case 'setup-failed':
      return (
        <GateMessage icon="alert" tone="amber" title="Your account isn’t ready yet" text={state.setupMessage ?? MESSAGES.setupFailed}>
          <ButtonLink to="/account">Go to the account page</ButtonLink>
        </GateMessage>
      )
    case 'ready':
      return state.user ? <Fragment key={state.user.uid}>{children(state.user)}</Fragment> : null
  }
}

/** One state of the gate: an icon heading, what is happening and what to do (shown as a status message). */
function GateMessage({
  title,
  text,
  busy,
  icon = 'user',
  tone = 'brand',
  children,
}: {
  title: string
  text: string
  busy?: boolean
  icon?: IconName
  tone?: ChipTone
  children?: ReactNode
}) {
  return (
    <Card className="space-y-4">
      <div className="flex items-start gap-3">
        <IconBadge icon={busy ? 'clock' : icon} tone={busy ? 'slate' : tone} className={busy ? 'motion-safe:animate-pulse' : undefined} />
        <div className="min-w-0 space-y-1 self-center">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h2>
          <p role="status" className="leading-relaxed text-slate-700">
            {text}
          </p>
        </div>
      </div>
      {children}
    </Card>
  )
}
