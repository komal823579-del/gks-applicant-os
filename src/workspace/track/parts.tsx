import { useId, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { cx } from '../../components/cx'
import { Icon } from '../../components/Icon'
import { ButtonLink } from '../../components/ui'
import { accountPath } from '../nextPath'
import type { TrackToggleProps } from './context'

/**
 * The pieces of the Track button on a public Document Guide page (docs/phase-2/stage-4-plan.md D61), built like the
 * Save button (src/workspace/save/parts.tsx). No Firebase here: these files load on every device, signed in or not.
 */

export function TrackLayout({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('flex flex-col items-start gap-2', className)}>{children}</div>
}

/**
 * The Track button. As a toggle (`pressed` given) it shows "Track" or "Tracked"; for someone not signed in it opens
 * the sign-in panel (`expanded` given). `busy` keeps it focusable while it works, so focus is never lost.
 */
export function TrackButton({
  pressed,
  expanded,
  controls,
  busy = false,
  adding = false,
  onClick,
}: {
  pressed?: boolean
  expanded?: boolean
  controls?: string
  busy?: boolean
  adding?: boolean
  onClick?: () => void
}) {
  const on = pressed === true
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-controls={controls}
      aria-busy={busy || undefined}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-inset transition',
        on ? 'bg-brand-700 text-white ring-brand-700 hover:bg-brand-800' : 'bg-white text-brand-800 ring-brand-300 hover:bg-brand-50',
        busy && 'opacity-70',
      )}
    >
      <Icon name={on ? 'checkCircle' : 'listChecks'} className="h-4 w-4 shrink-0" />
      {adding ? 'Adding…' : on ? 'Tracked' : 'Track'}
    </button>
  )
}

/** The panel for someone not signed in: tracking needs an account; after signing in, the account page returns here. */
export function SignInPrompt({ className }: TrackToggleProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const { pathname, search } = useLocation()
  const back = `${pathname}${search}`
  return (
    <TrackLayout className={className}>
      <TrackButton expanded={open} controls={id} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div id={id} className="w-full rounded-xl bg-brand-50 p-3 text-left ring-1 ring-inset ring-brand-200">
          <p className="font-semibold text-slate-900">Track this document in your workspace</p>
          <p className="mt-0.5 text-sm text-slate-700">Sign in to follow its status, dates, translation and apostille, on any device.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink to={accountPath(back)}>Sign in</ButtonLink>
            <ButtonLink to={accountPath(back, 'create')} variant="secondary">
              Create an account
            </ButtonLink>
          </div>
        </div>
      )}
    </TrackLayout>
  )
}
