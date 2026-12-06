import type { EventDate } from '../content/model'
import { describeCountdown, differsFromKst, formatInstant, userTimeZone, type EventStatus } from '../domain/dates'
import { Badge } from './ui'

/** The official date as written (Korea time), plus the user's own time for the official times of day. */
export function EventTime({ date, timeZone = userTimeZone() }: { date: EventDate; timeZone?: string }) {
  const exact = date.precision === 'exact'
  const timed = date.timed ?? (exact ? 'both' : undefined)
  const local = (iso: string) => formatInstant(iso, timeZone)
  let converted: string | null = null
  if (exact && timed && differsFromKst(timeZone, timed === 'start' ? date.start : date.end)) {
    if (date.start === date.end) converted = local(date.end)
    else if (timed === 'both') converted = `${local(date.start)} – ${local(date.end)}`
    else if (timed === 'end') converted = `until ${local(date.end)}`
    else converted = `from ${local(date.start)}`
  }
  return (
    <div>
      <p className="font-medium text-slate-900">
        {date.display}
        {exact && <span className="ml-1 text-xs font-normal text-slate-500">Korea time (KST)</span>}
      </p>
      {converted && (
        <p className="text-xs text-slate-500" title={`Time zone: ${timeZone}`}>
          Your time: {converted}
        </p>
      )}
    </div>
  )
}

/** Status chip: past dates are history, never deadlines. */
export function EventStatusBadge({ status, date, now }: { status: EventStatus; date: EventDate; now: Date }) {
  if (status === 'past') return <Badge>Past · history</Badge>
  if (status === 'ongoing') return <Badge tone="warn">{describeCountdown({ date }, now)}</Badge>
  return <Badge tone="brand">Upcoming · {describeCountdown({ date }, now)}</Badge>
}
