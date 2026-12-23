import { useEffect, useId } from 'react'
import { cx } from '../../../components/cx'
import { Button } from '../../../components/ui'
import type { CompareRow } from '../../domain/savedView'
import { WorkspaceCard } from '../../ui/parts'

/**
 * Two or three saved entries side by side (PRD §8.1), built only from the public fields the explorers show and the
 * person's own status and priority. Laid out as one small card per field, with each entry's value under its name, so
 * it reads on a phone (no desktop-only table, PRD §20.4).
 */
export function CompareView({ title, names, rows, onClose }: { title: string; names: string[]; rows: CompareRow[]; onClose: () => void }) {
  const headingId = useId()
  useEffect(() => {
    document.getElementById(headingId)?.focus()
  }, [headingId])
  const columns = names.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
  return (
    <WorkspaceCard
      icon="columns"
      tone="violet"
      title={title}
      subtitle="From the app’s University Information files, with your own status and priority."
      headingProps={{ id: headingId, tabIndex: -1 }}
      action={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.label} className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{row.label}</h3>
            <dl className={cx('mt-1.5 grid gap-2', columns)}>
              {names.map((name, i) => (
                <div key={`${name}-${i}`} className="min-w-0">
                  <dt className="text-xs text-slate-500">{name}</dt>
                  <dd className="break-words text-sm font-medium text-slate-900">{row.values[i]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </WorkspaceCard>
  )
}
