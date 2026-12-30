import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { TimelineEvent } from '../../../content/model'
import { getSource } from '../../../content/sources'
import type { StoredDeadline } from '../../data/deadlineRepository'
import type { DeadlineActions } from '../../data/useDeadlines'
import { deadlineFromEvent, deadlineIdForEvent, officialChoices } from '../../domain/officialDeadlines'
import { PROGRAMME_SHORT } from '../../domain/officialDates'
import type { ProfileFields } from '../../domain/profile'
import { TRACK_LABELS } from '../../domain/profileView'
import { Chip, WorkspaceCard } from '../../ui/parts'
import { TextLink } from '../dashboard/parts'
import { LINK_CLASS } from '../roadmap/format'
import { NoticeLine, type Notice } from '../roadmap/parts'
import { CalendarLeaf, DueLines } from './parts'

/**
 * "Add an official date" (D45): the dates of the app's verified timeline for the profile's programme, GKS year and
 * track that have a day and haven't passed, and aren't followed yet. Never a typed date: an official deadline only
 * ever comes from the timeline, labelled Official, with its source.
 */
export function AddOfficialCard({
  profile,
  deadlines,
  personZone,
  now,
  actions,
}: {
  profile: Pick<ProfileFields, 'programme' | 'intendedYear' | 'track'>
  deadlines: readonly StoredDeadline[]
  personZone: string
  now: number
  actions: DeadlineActions
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [added, setAdded] = useState<{ id: string; title: string } | null>(null)
  const running = useRef(false)

  const choices = officialChoices(profile, new Date(now))
  const followed = new Set(deadlines.map((d) => d.id))
  const open = choices.filter((e) => !followed.has(deadlineIdForEvent(e)))
  const edition = profile.programme !== null && profile.intendedYear !== null ? `${profile.intendedYear} ${PROGRAMME_SHORT[profile.programme]}` : null

  const add = async (event: TimelineEvent) => {
    if (running.current) return
    running.current = true
    setBusy(event.id)
    setNotice(null)
    setAdded(null)
    const result = await actions.addOfficial(event)
    running.current = false
    setBusy(null)
    if (result.ok) {
      setAdded({ id: result.value.deadline.id, title: result.value.deadline.title })
      setNotice({
        tone: 'info',
        text: result.value.outcome === 'created' ? `“${event.title}” added to your deadlines.` : `“${event.title}” was in your deadlines already.`,
      })
    } else setNotice({ tone: 'error', text: result.message })
  }

  return (
    <WorkspaceCard
      icon="shield"
      title="Add an official date"
      subtitle={
        edition ? (
          <>
            {`From the app’s verified ${edition} timeline. `}
            <Link to="/timeline" className={LINK_CLASS}>
              See the timeline
            </Link>
          </>
        ) : undefined
      }
    >
      <NoticeLine notice={notice} busy={busy !== null} />
      {added && (
        <Link to={`/workspace/deadlines/${added.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 underline underline-offset-2">
          Open “{added.title}”
        </Link>
      )}
      {edition === null ? (
        <div>
          <p className="text-sm text-slate-700">Choose your programme and GKS year in your profile to add official dates.</p>
          <TextLink to="/workspace/profile">Open my profile</TextLink>
        </div>
      ) : choices.length === 0 ? (
        <p className="text-sm text-slate-700">{`No upcoming official dates with a set day in the app’s ${edition} timeline.`}</p>
      ) : open.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-slate-700">
          <Icon name="checkCircle" className="h-4 w-4 shrink-0 text-emerald-700" />
          {`You follow every upcoming official date the app has for ${edition}.`}
        </p>
      ) : (
        <ul aria-label="Official dates you can add" className="space-y-2.5">
          {open.map((e) => (
            <OfficialChoice key={e.id} event={e} personZone={personZone} busy={busy} onAdd={() => void add(e)} />
          ))}
        </ul>
      )}
    </WorkspaceCard>
  )
}

function OfficialChoice({ event: e, personZone, busy, onAdd }: { event: TimelineEvent; personZone: string; busy: string | null; onAdd: () => void }) {
  const due = deadlineFromEvent(e)
  const source = e.sourceIds[0] ? getSource(e.sourceIds[0]) : null
  return (
    <li className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <CalendarLeaf date={due.dueDate} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <h3 className="font-semibold leading-snug text-slate-900">{e.title}</h3>
        <span className="flex flex-wrap items-center gap-1.5">
          <Chip tone="brand" icon="shield">
            Official
          </Chip>
          <Chip tone="slate">{e.track === 'all' ? 'Both tracks' : TRACK_LABELS[e.track]}</Chip>
          {e.tentative && (
            <Chip tone="amber" icon="alert">
              Tentative
            </Chip>
          )}
          {source && (
            <Chip tone="slate" icon="link">
              {`Source: ${source.short}`}
            </Chip>
          )}
        </span>
        <DueLines deadline={due} personZone={personZone} />
        {e.who && <p className="text-xs text-slate-600">{`For: ${e.who}`}</p>}
        <Button variant="secondary" onClick={onAdd} disabled={busy !== null} label={`Add: “${e.title}”`} className="w-full sm:w-auto">
          <Icon name="plus" className="h-4 w-4" />
          {busy === e.id ? 'Adding…' : 'Add'}
        </Button>
      </div>
    </li>
  )
}
