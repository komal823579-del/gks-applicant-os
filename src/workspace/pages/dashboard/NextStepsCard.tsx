import { useEffect, useRef, useState } from 'react'
import { cx } from '../../../components/cx'
import { TrustBadge } from '../../../components/trust'
import { Button } from '../../../components/ui'
import { useProfile } from '../../../storage/hooks'
import type { SaveResult } from '../../data/useProfileRecord'
import { deviceAnswerLine, nextSteps, type NextStep } from '../../domain/nextSteps'
import type { ProfileFields } from '../../domain/profile'
import { withDeviceAnswers, type DeviceAnswer } from '../../domain/profileView'
import { SectionCard, TextLink } from './parts'

/**
 * "What to do next" (docs/phase-2/stage-2-plan.md §6.2): the items from nextSteps, each with why it is suggested and
 * where to go. The Start Here answers saved on this device go into the profile with one tap (D18): only empty details
 * are filled, and nothing on the device changes.
 */

interface Notice {
  tone: 'error' | 'info'
  text: string
}

function addedMessage(count: number): string {
  return count === 1 ? 'Added 1 answer to your profile.' : `Added ${count} answers to your profile.`
}

export function NextStepsCard({ fields, save }: { fields: ProfileFields; save: (fields: ProfileFields) => Promise<SaveResult> }) {
  const [device] = useProfile()
  const steps = nextSteps(fields, device)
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
    <SectionCard title="What to do next">
      <div>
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
        <ul className="space-y-3">
          {steps.map((step) => (
            <StepItem key={step.kind} step={step} busy={busy} onCopy={(answers) => void copyAnswers(answers)} />
          ))}
        </ul>
      </div>
    </SectionCard>
  )
}

function StepItem({ step, busy, onCopy }: { step: NextStep; busy: boolean; onCopy: (answers: DeviceAnswer[]) => void }) {
  return (
    <li className="rounded-xl p-3 ring-1 ring-inset ring-slate-200 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-900">{step.title}</h3>
        {/* Start Here's next steps are our advice, not an official rule. */}
        {step.kind === 'stage' && <TrustBadge trust="platform-guidance" />}
      </div>
      <p className="mt-1 text-sm text-slate-600">{step.why}</p>

      {step.kind === 'device-answers' && (
        <>
          <ul className="mt-2 space-y-1 text-sm text-slate-800">
            {step.answers.map((a) => (
              <li key={a.field}>{deviceAnswerLine(a)}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <Button onClick={() => onCopy(step.answers)} disabled={busy} className="w-full sm:w-auto">
              {busy ? 'Saving…' : 'Use these answers'}
            </Button>
            <p className="text-xs text-slate-500">Nothing on this device changes.</p>
          </div>
        </>
      )}

      {step.kind === 'stage' && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
          {step.todo.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}

      {step.links.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-x-4">
          {step.links.map((l) => (
            <li key={l.to}>
              <TextLink to={l.to}>{l.label}</TextLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
