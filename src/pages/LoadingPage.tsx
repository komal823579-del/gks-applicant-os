import { APP_NAME } from '../content/config'

/** Shown for a moment while the first page of a visit loads. */
export function LoadingPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-12" aria-busy="true">
      <p className="text-sm font-semibold text-brand-700">{APP_NAME}</p>
      <p className="mt-2 text-slate-600" role="status">
        Loading…
      </p>
    </main>
  )
}
