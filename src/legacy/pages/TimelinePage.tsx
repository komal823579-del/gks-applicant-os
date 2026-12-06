import { useState } from 'react'
import { CycleNotice } from '../components/CycleNotice'
import { FactList, SourceChips, VerifyBadge } from '../components/Facts'
import { LocalTime } from '../components/LocalTime'
import { ProgramSwitcher } from '../components/ProgramSwitcher'
import { useProgramView } from '../components/useProgramView'
import { Badge, Card, PageHeader, Segmented, SectionTitle } from '../components/ui'
import { cx } from '../components/cx'
import { CURRENT_CYCLE_BY_PROGRAM } from '../content/cycles'
import type { TrackId } from '../content/types'
import { describeCountdown, eventStatus, nextEvent } from '../../domain/dates'
import { eventsForTrack, TRACK_LABELS } from '../domain/timeline'
import { useTrack } from '../../storage/hooks'
import { useNow } from '../../pwa/usePwa'

export function TimelinePage() {
  const [program, setProgram] = useProgramView()
  const profileTrack = useTrack()
  const [track, setTrack] = useState<TrackId | 'undecided'>(profileTrack)
  const now = useNow()
  const cycle = CURRENT_CYCLE_BY_PROGRAM[program]
  const events = eventsForTrack(cycle, track)
  const next = cycle.role === 'current' ? nextEvent(events, now) : undefined

  return (
    <div className="space-y-5">
      <PageHeader title="Timeline" intro="Every official date for the cycle, with the time converted to your time zone where the guideline gives one." />
      <ProgramSwitcher value={program} onChange={setProgram} />
      <CycleNotice cycle={cycle} />
      <Segmented<TrackId | 'undecided'>
        label="Track"
        value={track}
        onChange={setTrack}
        options={[
          { value: 'undecided', label: 'All tracks' },
          { value: 'embassy', label: 'Embassy' },
          { value: 'university', label: 'University' },
        ]}
      />

      <ol className="relative space-y-3 border-l-2 border-slate-200 pl-5" aria-label={`${cycle.shortName} timeline`}>
        {events.map((e) => {
          const status = eventStatus(e.date, now)
          const isNext = next?.id === e.id
          return (
            <li key={e.id} className="relative">
              <span
                aria-hidden="true"
                className={cx(
                  'absolute -left-[1.72rem] top-5 h-3.5 w-3.5 rounded-full ring-4 ring-slate-50',
                  status === 'past' ? 'bg-slate-300' : status === 'ongoing' || isNext ? 'bg-brand-600' : 'bg-white ring-slate-50 border-2 border-brand-300',
                )}
              />
              <Card as="div" className={cx(isNext && 'border-brand-300 ring-2 ring-brand-100', status === 'past' && 'opacity-75')}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-brand-800">{e.date.display}</span>
                  {status === 'ongoing' && <Badge tone="brand">Now</Badge>}
                  {isNext && status !== 'ongoing' && <Badge tone="brand">Next</Badge>}
                  {status === 'past' && <Badge>Passed</Badge>}
                  {e.track !== 'all' && track === 'undecided' && <Badge>{TRACK_LABELS[e.track]}</Badge>}
                </div>
                <h3 className="mt-1 font-semibold text-slate-900">{e.title}</h3>
                {e.detail && <p className="mt-1 text-sm leading-relaxed text-slate-600">{e.detail}</p>}
                <LocalTime event={e} />
                {status !== 'past' && cycle.role === 'current' && <p className="mt-1 text-sm font-medium text-brand-800">{describeCountdown(e, now)}</p>}
                {e.note && <p className="mt-1 text-sm text-slate-500">{e.note}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <VerifyBadge verification={e.verification} />
                  <SourceChips ids={e.sourceIds} />
                </div>
              </Card>
            </li>
          )
        })}
      </ol>

      <Card>
        <SectionTitle>Good to know</SectionTitle>
        <FactList facts={[...cycle.timelineNotes, ...cycle.nextCycle]} />
      </Card>
    </div>
  )
}
