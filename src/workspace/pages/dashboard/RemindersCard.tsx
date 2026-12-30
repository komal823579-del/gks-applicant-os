import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import type { RemindersLoad } from '../../data/useReminders'
import { longDate } from '../../domain/zonedTime'
import { EmptyState, WorkspaceCard } from '../../ui/parts'
import { ReminderSummary } from '../reminders/parts'
import { LoadingLine, RetryPanel, TextLink } from './parts'
import { useRetry } from './useRetry'

/** The reminders the Overview shows; the rest are on the Reminders page. */
const SHOWN = 3

const REMINDERS_LINK = { label: 'Open reminders', to: '/workspace/reminders' } as const

/**
 * Reminders on the Overview (docs/phase-2/stage-4-plan.md D55): the first three due now, and the way to the Reminders
 * page with the rest, the history and the settings.
 */
export function RemindersCard({ load, reload }: { load: RemindersLoad; reload: () => void }) {
  const { retry, headingProps } = useRetry(load.state, reload)
  return (
    <WorkspaceCard icon="bell" tone="amber" title="Reminders" headingProps={headingProps}>
      {load.state === 'loading' && <LoadingLine>Opening your reminders…</LoadingLine>}
      {load.state === 'error' && <RetryPanel message={load.message} onRetry={retry} />}
      {load.state === 'loaded' && <Body load={load} />}
    </WorkspaceCard>
  )
}

function Body({ load }: { load: Extract<RemindersLoad, { state: 'loaded' }> }) {
  const { settings, current, today } = load
  if (!settings.inAppEnabled)
    return (
      <div>
        <p className="text-sm text-slate-700">Reminders are off.</p>
        <TextLink to={REMINDERS_LINK.to}>Reminder settings</TextLink>
      </div>
    )
  if (settings.pausedUntil !== null && settings.pausedUntil >= today)
    return (
      <div>
        <p className="text-sm text-slate-700">{`Reminders are paused until the end of ${longDate(settings.pausedUntil)}.`}</p>
        <TextLink to={REMINDERS_LINK.to}>Reminder settings</TextLink>
      </div>
    )
  return (
    <>
      {current.length === 0 ? (
        <EmptyState icon="checkCircle" title="Nothing due right now" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {current.slice(0, SHOWN).map((r) => (
            <li key={r.id}>
              <Link to={r.href} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                <ReminderSummary reminder={r} link={false} />
                <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {current.length > SHOWN && <p className="text-sm text-slate-600">{`And ${current.length - SHOWN} more.`}</p>}
      <TextLink to={REMINDERS_LINK.to}>{REMINDERS_LINK.label}</TextLink>
    </>
  )
}
