import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AdviceBlock, NotPublishedNotice, OfficialBlock } from '../components/guideParts'
import { NextStep, PageIndex } from '../components/NextStep'
import { CheckedOn, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Button, Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import {
  APPLICANT_EXPERIENCES,
  APPLICANT_EXPERIENCES_EMPTY,
  INTERVIEW_CHECKED,
  INTERVIEW_INDIA,
  INTERVIEW_NOT_PUBLISHED,
  INTERVIEW_OFFICIAL,
  INTERVIEW_YEAR,
  PRACTICE_ADVICE,
  PRACTICE_THEMES,
  PREPARATION_CHECKLIST,
  SELF_REVIEW_PROMPTS,
  type PracticeQuestion,
} from '../content/guides/interview'
import { notesAsText, practiceProgress } from '../domain/interview'
import { useInterview } from '../storage/hooks'
import { MAX_NOTE_CHARS } from '../storage/schema'

/** Delay before a note being typed is saved; leaving the box saves at once. */
const SAVE_DELAY_MS = 400

const numberFormat = new Intl.NumberFormat('en-GB')

/** A note for one practice question, saved on the device shortly after typing stops, when the box is left, and when the page is left. */
function NoteField({ question, saved, onSave }: { question: PracticeQuestion; saved: string; onSave: (id: string, text: string) => void }) {
  const id = useId()
  const [text, setText] = useState(saved)
  const [status, setStatus] = useState<'idle' | 'pending' | 'saved'>('idle')
  const pending = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flush = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (pending.current === null) return
    onSave(question.id, pending.current)
    pending.current = null
    setStatus('saved')
  }

  // Save what is still pending when the page is left.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (pending.current !== null) onSave(question.id, pending.current)
    },
    [question.id, onSave],
  )

  const onChange = (value: string) => {
    const next = value.slice(0, MAX_NOTE_CHARS)
    setText(next)
    pending.current = next
    setStatus('pending')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flush, SAVE_DELAY_MS)
  }

  const left = MAX_NOTE_CHARS - text.length
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        Your notes<span className="sr-only">: {question.text}</span>
      </label>
      <textarea
        id={id}
        value={text}
        maxLength={MAX_NOTE_CHARS}
        rows={3}
        onChange={(e) => onChange(e.target.value)}
        onBlur={flush}
        className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/30"
      />
      <p className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-slate-500">
        <span aria-live="polite">{status === 'pending' ? 'Saving…' : text ? 'Saved on this device' : ''}</span>
        <span>
          {numberFormat.format(text.length)} / {numberFormat.format(MAX_NOTE_CHARS)} characters{left < 200 && ` (${numberFormat.format(left)} left)`}
        </span>
      </p>
    </div>
  )
}

function QuestionItem({
  question,
  note,
  practised,
  onSave,
  onPractised,
}: {
  question: PracticeQuestion
  note: string
  practised: boolean
  onSave: (id: string, text: string) => void
  onPractised: (id: string, done: boolean) => void
}) {
  const checkId = useId()
  return (
    <li className="space-y-2 py-3 first:pt-0 last:pb-0">
      <p className="font-medium text-slate-900">{question.text}</p>
      <div className="flex min-h-11 items-center gap-2">
        <input
          id={checkId}
          type="checkbox"
          checked={practised}
          onChange={(e) => onPractised(question.id, e.target.checked)}
          className="h-5 w-5 rounded border-slate-400 text-brand-700 focus:ring-brand-600"
        />
        <label htmlFor={checkId} className="text-sm text-slate-800">
          Practised<span className="sr-only">: {question.text}</span>
        </label>
      </div>
      <NoteField question={question} saved={note} onSave={onSave} />
    </li>
  )
}

function CopyNotes({ text }: { text: string }) {
  const [message, setMessage] = useState<string | null>(null)
  const copy = () => {
    if (!navigator.clipboard) {
      setMessage('Copying is not available in this browser. Select your notes in the boxes and copy them yourself.')
      return
    }
    navigator.clipboard.writeText(text).then(
      () => setMessage('Your notes were copied. Paste them wherever you like.'),
      () => setMessage('Copying is not available in this browser. Select your notes in the boxes and copy them yourself.'),
    )
  }
  return (
    <div>
      <Button variant="secondary" onClick={copy} disabled={!text}>
        Copy my notes
      </Button>
      <p className="mt-1 text-xs text-slate-500" aria-live="polite">
        {message ?? (text ? 'Copies your notes and practised marks as plain text.' : 'Nothing to copy yet.')}
      </p>
    </div>
  )
}

/** Heading of a part that is our own material, with its Platform Guidance badge. */
function GuidanceHeading({ id, children }: { id: string; children: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <h2 id={id} className="scroll-mt-20 text-lg font-semibold text-slate-900">
        {children}
      </h2>
      <TrustBadge trust="platform-guidance" />
    </div>
  )
}

export function InterviewPage() {
  const [interview, { setNote, setPractised }] = useInterview()
  const progress = practiceProgress(PRACTICE_THEMES, interview)
  const notesText = notesAsText(PRACTICE_THEMES, interview)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Interview preparation"
        intro="What the official texts say about the evaluation and interviews in each round, kept apart from our own practice material: question themes, practice questions with your notes, self-review prompts and a preparation checklist."
        meta={
          <>
            <YearBadge label={INTERVIEW_YEAR} />
            <CheckedOn date={INTERVIEW_CHECKED} />
          </>
        }
      />

      <Callout tone="warn" icon="alert" title="No official interview questions are published">
        <p>
          The guideline does not describe the interview format or its questions. The practice questions on this page are ours, written to help you prepare; no
          embassy or university has said it will ask them.
        </p>
      </Callout>

      <PageIndex
        items={[
          { id: 'official', label: 'What the official texts say' },
          { id: 'india', label: 'India' },
          { id: 'practice', label: 'Practice questions and notes' },
          { id: 'self-review', label: 'Self-review prompts' },
          { id: 'checklist', label: 'Preparation checklist' },
          { id: 'experiences', label: 'Applicant experiences' },
        ]}
      />

      <Card className="scroll-mt-20">
        <SectionTitle id="official">What the official texts say</SectionTitle>
        <p className="-mt-1 mb-3 text-sm text-slate-600">
          The 2027 guideline, the latest published, with NIIED’s notice of 2 December 2026 and the universities’ own University Track plans. Dates are on the{' '}
          <Link to="/timeline" className="font-medium text-brand-700 underline underline-offset-2">
            Timeline
          </Link>
          .
        </p>
        <div className="space-y-3">
          {INTERVIEW_OFFICIAL.map((s) => (
            <OfficialBlock key={s.id} title={s.title} year={INTERVIEW_YEAR} requirementIds={s.requirementIds} points={s.points} recordsAfter />
          ))}
          <NotPublishedNotice item={INTERVIEW_NOT_PUBLISHED} title="Not published: the interview itself" />
        </div>
      </Card>

      <Card className="scroll-mt-20">
        <SectionTitle id="india">India</SectionTitle>
        <p className="-mt-1 mb-3 text-sm text-slate-600">For Indian citizens on the Embassy Track. Procedures in other countries differ.</p>
        <div className="space-y-3">
          <OfficialBlock title="What KEC India published" year={INTERVIEW_YEAR} requirementIds={INTERVIEW_INDIA.requirementIds} points={INTERVIEW_INDIA.points} recordsAfter />
          <NotPublishedNotice item={INTERVIEW_INDIA.notPublished} />
        </div>
      </Card>

      <section aria-labelledby="practice" className="space-y-5">
        <Card as="div" className="scroll-mt-20">
          <GuidanceHeading id="practice">Practice questions and notes</GuidanceHeading>
          <p className="text-sm leading-relaxed text-slate-700">
            Our practice material, grouped by common themes. These are not official questions. Answer each one aloud, write down the points you want to remember,
            and mark it when you have practised it.
          </p>
          <div className="mt-3">
            <Callout tone="neutral" icon="shield" title="Your notes stay on this device">
              <p>
                Notes and practised marks are saved only in this browser, as you type. Nothing is sent anywhere. Do not write ID or passport numbers in them. You
                can export or delete them in{' '}
                <Link to="/settings" className="font-semibold underline underline-offset-2">
                  Your data and privacy
                </Link>
                .
              </p>
            </Callout>
          </div>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <p className="text-sm text-slate-800" aria-live="polite">
              <span className="text-xl font-bold text-slate-900">
                {progress.done} of {progress.total}
              </span>{' '}
              questions practised
            </p>
            <CopyNotes text={notesText} />
          </div>
          <div className="mt-3">
            <AdviceBlock advice={PRACTICE_ADVICE} title="How to practise" />
          </div>
        </Card>

        {PRACTICE_THEMES.map((t) => (
          <Card key={t.id} as="article" className="scroll-mt-20">
            <h3 id={`theme-${t.id}`} className="scroll-mt-20 text-base font-semibold text-slate-900">
              {t.title}
            </h3>
            <p className="mt-0.5 text-sm text-slate-600">{t.focus}</p>
            <ul className="mt-3 divide-y divide-slate-100">
              {t.questions.map((q) => (
                <QuestionItem
                  key={q.id}
                  question={q}
                  note={interview.notes[q.id] ?? ''}
                  practised={interview.practised[q.id] === true}
                  onSave={setNote}
                  onPractised={setPractised}
                />
              ))}
            </ul>
          </Card>
        ))}
      </section>

      <Card className="scroll-mt-20">
        <GuidanceHeading id="self-review">Self-review prompts</GuidanceHeading>
        <p className="mb-2 text-sm text-slate-600">Ask yourself these after each practice answer.</p>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
          {SELF_REVIEW_PROMPTS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </Card>

      <Card className="scroll-mt-20">
        <GuidanceHeading id="checklist">Preparation checklist</GuidanceHeading>
        <p className="mb-3 text-sm text-slate-600">
          The official instructions are in{' '}
          <Link to={{ hash: '#official' }} className="font-medium text-brand-700 underline underline-offset-2">
            What the official texts say
          </Link>
          ; the list below is ours.
        </p>
        <AdviceBlock advice={PREPARATION_CHECKLIST} title="Before the interview" />
        <p className="mt-3 text-sm">
          <Link to="/checklist#interview" className="font-medium text-brand-700 underline underline-offset-2">
            Master Checklist: interview preparation
          </Link>
        </p>
      </Card>

      <Card className="scroll-mt-20">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h2 id="experiences" className="scroll-mt-20 text-lg font-semibold text-slate-900">
            Applicant experiences
          </h2>
          <TrustBadge trust="applicant-experience" />
        </div>
        {APPLICANT_EXPERIENCES.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm leading-relaxed text-slate-600">{APPLICANT_EXPERIENCES_EMPTY}</p>
        ) : (
          <ul className="space-y-3">
            {APPLICANT_EXPERIENCES.map((e) => (
              <li key={e.id}>
                <p className="font-medium text-slate-900">{e.title}</p>
                <p className="text-xs text-slate-500">{e.context}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{e.text}</p>
                <Sources ids={e.sourceIds} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <NextStep to="/after-selection" label="After selection" description="What selected scholars must do: final choice, documents, invitation letter, visa." />
    </div>
  )
}
