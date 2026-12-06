import type { TimelineEvent } from '../content/types'
import { differsFromKst, formatInstant, userTimeZone } from '../../domain/dates'

/** For exact-time events, shows the start/end converted to the user's own time zone. */
export function LocalTime({ event }: { event: TimelineEvent }) {
  if (event.date.precision !== 'exact') return null
  const tz = userTimeZone()
  if (!differsFromKst(tz, event.date.end)) return null
  const single = event.date.start === event.date.end
  return (
    <p className="text-xs text-slate-500">
      Your time:{' '}
      {single ? formatInstant(event.date.end, tz) : `${formatInstant(event.date.start, tz)} – ${formatInstant(event.date.end, tz)}`}
    </p>
  )
}
