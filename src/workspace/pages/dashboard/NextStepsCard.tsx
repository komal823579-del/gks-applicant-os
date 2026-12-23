import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Icon, type IconName } from '../../../components/Icon'
import { TrustBadge } from '../../../components/trust'
import { Button } from '../../../components/ui'
import { useProfile } from '../../../storage/hooks'
import type { SaveResult } from '../../data/useProfileRecord'
import { deviceAnswerLine, nextSteps, type NextStep, type StepRecords } from '../../domain/nextSteps'
import type { ProfileFields } from '../../domain/profile'
import { withDeviceAnswers, type DeviceAnswer } from '../../domain/profileView'
import { Chip, HScroll, IconBadge, TaskStatusChip, WorkspaceSection } from '../../ui/parts'
import type { ChipTone } from '../../ui/tones'
import { TextLink } from './parts'

/**
 * "What to do next" (docs/phase-2/stage-2-plan.md §6.2, stage-3-plan.md §7): the items from nextSteps as tiles that
 * scroll sideways on phones, each with why it is suggested and where to go. The Start Here answers saved on this
 * device go into the profile with one tap (D18): only empty details are filled, and nothing on the device changes.
 */

interface Notice {
  tone: 'error' | 'info'
  text: string
}

function addedMessage(count: number): string {
  return count === 1 ? 'Added 1 answer to your profile.' : `Added ${count} answers to your profile.`
}

/** Each kind of item's icon. The colours only set tiles apart; the words say what each is. */
const STEP_LOOK: Record<NextStep['kind'], { icon: IconName; tone: ChipTone }> = {
  'device-answers': { icon: 'phone', tone: 'sky' },
  'plan-details': { icon: 'user', tone: 'brand' },
  'create-roadmap': { icon: 'route', tone: 'violet' },
  'task-due': { icon: 'clock', tone: 'amber' },
  'continue-roadmap': { icon: 'listChecks', tone: 'violet' },
  stage: { icon: 'flag', tone: 'brand' },
  'save-universities': { icon: 'bookmark', tone: 'sky' },
  'compare-shortlist': { icon: 'columns', tone: 'sky' },
  tracks: { icon: 'scale', tone: 'violet' },
}

export function NextStepsCard({
  fields,
  save,
  records = {},
  today,
}: {
  fields: ProfileFields
  save: (fields: ProfileFields) => Promise<SaveResult>
  /** The roadmap and saved-universities summaries, once read. */
  records?: StepRecords
  /** Today (YYYY-MM-DD) in the person's zone, to mark a due date that has passed. */
  today?: string
}) {
  const [device] = useProfile()
  const steps = nextSteps(fields, device, undefined, records)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)
  const noticeRef = useRef<HTMLDivElement>(null)

  // As on the account page: when the outcome appears and focus was lost (the button was disabled while saving, or
  // went away with its item), focus moves to the message, so keyboard users carry on from here.
  useEffect(() => {
    if (busy || !notice) return
    const active = document.activeElement
    if (!active || active === document.body) noticeRef.current?.focus()
  }, [busy, notice])

  async function copyAnswers(answers: DeviceAnswer[]) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setNotice(null)
    try {
      const result = await save(withDeviceAnswers(fields, answers))
      setNotice(result.ok ? { tone: 'info', text: addedMessage(result.changed.length) } : { tone: 'error', text: result.message })
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <WorkspaceSection
      icon="target"
      title="What to do next"
      action={
        steps.length > 1 ? (
          // Only phones scroll the tiles sideways; wider screens show them all in a grid.
          <span aria-hidden="true" className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 sm:hidden">
            Swipe
            <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </span>
        ) : undefined
      }
    >
      {/* The message stays here, at the top, after the answers' item has gone. */}
      <div ref={noticeRef} tabIndex={-1} className="outline-none">
        {notice?.tone === 'error' && (
          <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {notice.text}
          </p>
        )}
        <p role="status" className={cx(notice?.tone === 'info' && 'mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200')}>
          {notice?.tone === 'info' ? notice.text : ''}
        </p>
      </div>
      {steps.length > 0 ? (
        <HScroll label="Next steps">
          {steps.map((step) => (
            <StepTile key={step.kind} step={step} busy={busy} today={today} onCopy={(answers) => void copyAnswers(answers)} />
          ))}
        </HScroll>
      ) : (
        <p className="text-sm text-slate-600">Nothing to suggest right now.</p>
      )}
    </WorkspaceSection>
  )
}

/**
 * One item as a tile. An item with a single link and nothing else to press is one big link (the whole tile can be
 * tapped); items with a button or several links keep them separate.
 */
function StepTile({ step, busy, today, onCopy }: { step: NextStep; busy: boolean; today?: string; onCopy: (answers: DeviceAnswer[]) => void }) {
  const look = STEP_LOOK[step.kind]
  const whole = step.kind !== 'device-answers' && step.kind !== 'stage' && step.links.length === 1 ? step.links[0] : null
  return (
    <li
      className={cx(
        'relative flex w-[80%] max-w-xs shrink-0 snap-start flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/60 sm:w-auto sm:max-w-none',
        // The ring is drawn inside the tile, so the sideways-scrolling row can't clip it.
        whole && 'transition-colors hover:border-brand-300 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-brand-600 has-[a:focus-visible]:ring-inset motion-reduce:transition-none',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <IconBadge icon={look.icon} tone={look.tone} />
        {/* Start Here's next steps are our advice, not an official rule. */}
        {step.kind === 'stage' && <TrustBadge trust="platform-guidance" />}
        {step.kind === 'task-due' && (
          <span className="flex flex-wrap justify-end gap-1">
            {today !== undefined && step.dueDate < today && <Chip tone="rose">Overdue</Chip>}
            <TaskStatusChip status={step.status} />
          </span>
        )}
      </div>
      <h3 className="mt-3 leading-snug font-semibold break-words text-slate-900">{step.title}</h3>
      <p className="mt-1 text-sm text-slate-600">{step.why}</p>

      {step.kind === 'device-answers' && (
        <>
          <ul className="mt-3 space-y-1.5 text-sm text-slate-800">
            {step.answers.map((a) => (
              <li key={a.field} className="flex items-start gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                <span>{deviceAnswerLine(a)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto space-y-2 pt-4">
            <Button onClick={() => onCopy(step.answers)} disabled={busy} className="w-full">
              {busy ? 'Saving…' : 'Use these answers'}
            </Button>
            <p className="text-xs text-slate-500">Nothing on this device changes.</p>
          </div>
        </>
      )}

      {step.kind === 'stage' && (
        <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-slate-700">
          {step.todo.map((t) => (
            <li key={t} className="flex items-start gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      )}

      {whole ? (
        <Link
          to={whole.to}
          className="mt-auto inline-flex min-h-11 items-center gap-1 pt-2 text-sm font-medium text-brand-700 underline-offset-2 after:absolute after:inset-0 after:rounded-2xl hover:underline"
        >
          {whole.label}
          <Icon name="chevronRight" className="h-4 w-4 shrink-0" />
        </Link>
      ) : (
        step.links.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-x-4 pt-2">
            {step.links.map((l) => (
              <li key={l.to}>
                <TextLink to={l.to}>{l.label}</TextLink>
              </li>
            ))}
          </ul>
        )
      )}
    </li>
  )
}
