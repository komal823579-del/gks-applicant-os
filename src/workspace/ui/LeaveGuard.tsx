import { useEffect, useId, useRef } from 'react'
import { useBlocker } from 'react-router'

/**
 * While a page has changes not saved yet (`active`): moving to another page in the app asks first, in a small panel
 * at the bottom of the screen; closing or reloading the tab gets the browser's own question. React Router allows one
 * blocker at a time, so a page renders at most one LeaveGuard.
 */
export function LeaveGuard({ active }: { active: boolean }) {
  const id = useId()
  const blocker = useBlocker(({ currentLocation, nextLocation }) => active && currentLocation.pathname !== nextLocation.pathname)
  const stay = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!active) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])

  // Nothing left to save (saved, or the edits undone): let a waiting move go ahead.
  useEffect(() => {
    if (!active && blocker.state === 'blocked') blocker.proceed()
  }, [active, blocker])

  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked) stay.current?.focus()
  }, [blocked])

  if (!blocked) return null
  return (
    <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6">
      <div
        role="alertdialog"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') blocker.reset()
        }}
        className="w-full max-w-md rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-lg"
      >
        <p id={`${id}-title`} className="font-semibold">
          Leave without saving?
        </p>
        <p id={`${id}-text`} className="mt-1 text-sm text-slate-200">
          Some changes on this page aren’t saved yet.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button ref={stay} type="button" onClick={() => blocker.reset()} className="min-h-11 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900">
            Stay on this page
          </button>
          <button type="button" onClick={() => blocker.proceed()} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/40 hover:bg-white/10">
            Leave without saving
          </button>
        </div>
      </div>
    </div>
  )
}
