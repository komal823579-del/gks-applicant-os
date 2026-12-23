import { useId, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { cx } from '../../components/cx'
import { Icon } from '../../components/Icon'
import { ButtonLink } from '../../components/ui'
import { accountPath } from '../nextPath'
import { saveContext, type SaveToggleProps } from './context'

/**
 * The pieces of the Save buttons on the public University and Department pages (docs/phase-2/stage-3-plan.md D32).
 * No Firebase here: these files load on every device, signed in or not.
 */

export function SaveLayout({ align = 'start', className, children }: { align?: 'start' | 'end'; className?: string; children: ReactNode }) {
  return <div className={cx('flex flex-col gap-2', align === 'end' ? 'items-end' : 'items-start', className)}>{children}</div>
}

/**
 * The Save button. As a toggle (`pressed` given) it shows "Save" or "Saved"; for someone not signed in it opens the
 * sign-in panel (`expanded` given). `busy` keeps it focusable while it works, so focus is never lost.
 */
export function SaveButton({
  pressed,
  expanded,
  controls,
  busy = false,
  saving = false,
  context,
  onClick,
}: {
  pressed?: boolean
  expanded?: boolean
  controls?: string
  busy?: boolean
  saving?: boolean
  context?: string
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
      aria-label={context ? `${saving ? 'Saving…' : on ? 'Saved' : 'Save'}: ${context}` : undefined}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-inset transition',
        on ? 'bg-brand-700 text-white ring-brand-700 hover:bg-brand-800' : 'bg-white text-brand-800 ring-brand-300 hover:bg-brand-50',
        busy && 'opacity-70',
      )}
    >
      <Icon name={on ? 'bookmarkCheck' : 'bookmark'} className="h-4 w-4 shrink-0" />
      {saving ? 'Saving…' : on ? 'Saved' : 'Save'}
    </button>
  )
}

/** The panel for someone not signed in: saving needs an account; after signing in, the account page returns here. */
export function SignInPrompt({ target, name, align, className }: SaveToggleProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const { pathname, search } = useLocation()
  const back = `${pathname}${search}`
  return (
    <SaveLayout align={align} className={className}>
      <SaveButton expanded={open} controls={id} context={saveContext(target, name)} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div id={id} className="w-full rounded-xl bg-brand-50 p-3 text-left ring-1 ring-inset ring-brand-200">
          <p className="font-semibold text-slate-900">{target.kind === 'university' ? 'Save universities to your workspace' : 'Save departments to your workspace'}</p>
          <p className="mt-0.5 text-sm text-slate-700">Sign in to keep your list in your account, on any device.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink to={accountPath(back)}>Sign in</ButtonLink>
            <ButtonLink to={accountPath(back, 'create')} variant="secondary">
              Create an account
            </ButtonLink>
          </div>
        </div>
      )}
    </SaveLayout>
  )
}
