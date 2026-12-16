import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AdviceBlock, NotPublishedNotice, OfficialBlock } from '../components/guideParts'
import { Fold, HeadsUp } from '../components/fold'
import { plural } from '../components/foldCounts'
import { Icon } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { CheckedOn, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Button, Card, PageHeader } from '../components/ui'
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

/**
 * One question at a time, large, to answer aloud: a quicker way through the
 * practice questions than scrolling. Starts at the first question not yet practised.
 */
function PracticeDeck({ practised, onPractised }: { practised: Record<string, boolean>; onPractised: (id: string, done: boolean) => void }) {
  const questions = PRACTICE_THEMES.flatMap((t) => t.questions.map((q) => ({ q, theme: t.title })))
  const firstOpen = Math.max(0, questions.findIndex(({ q }) => practised[q.id] !== true))
  const [index, setIndex] = useState<number | null>(null)
  const at = index ?? firstOpen
  const { q, theme } = questions[at]
  const next = () => setIndex((at + 1) % questions.length)
  const done = practised[q.id] === true
  return (
    <div className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-900 p-4 text-white shadow-sm">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-brand-100">
        <span>
          Question {at + 1} of {questions.length} · {theme}
        </span>
        {done && <span className="rounded-full bg-white/15 px-2 py-0.5">Practised</span>}
      </div>
      <p className="mt-3 min-h-16 text-xl font-semibold leading-snug" aria-live="polite">
        {q.text}
      </p>
      <p className="mt-2 text-sm text-brand-100">Answer aloud, then mark it or move on.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            onPractised(q.id, true)
            next()
          }}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-brand-900 hover:bg-brand-50"
        >
          <Icon name="check" className="h-4 w-4" />
          {done ? 'Practised again, next' : 'Practised, next'}
        </button>
        <button type="button" onClick={next} className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/40 hover:bg-white/10">
          Skip
        </button>
        <button
          type="button"
          onClick={() => setIndex((at - 1 + questions.length) % questions.length)}
          className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-white hover:bg-white/10"
        >
          Back
        </button>
      </div>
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
        intro="What the official texts say, then practice questions with your own notes. The practice material is ours, not official."
        meta={
          <>
            <YearBadge label={INTERVIEW_YEAR} />
            <CheckedOn date={INTERVIEW_CHECKED} />
          </>
        }
      />

      <HeadsUp
        items={[
          {
            key: 'no-questions',
            title: 'No official interview questions are published',
            children: (
              <p>
                The guideline does not describe the interview format or its questions. The practice questions on this page are ours, written to help you prepare;
                no embassy or university has said it will ask them.
              </p>
            ),
          },
          {
            key: 'device',
            icon: 'shield',
            tone: 'neutral',
            title: 'Your notes stay on this device',
            children: (
              <p>
                Notes and practised marks are saved only in this browser, as you type. Nothing is sent anywhere. Do not write ID or passport numbers in them. You can
                export or delete them in{' '}
                <Link to="/settings" className="font-semibold underline underline-offset-2">
                  Your data and privacy
                </Link>
                .
              </p>
            ),
          },
        ]}
      />

      <div className="space-y-3">
        <Fold
          id="official"
          icon="scale"
          title="What the official texts say"
          hint="The evaluation and the interviews in each round."
          counts={[
            { label: plural(INTERVIEW_OFFICIAL.reduce((n, s) => n + s.requirementIds.length + s.points.length, 0), 'official point'), tone: 'official' },
            { label: 'Not verified', tone: 'warn' },
          ]}
        >
          <p className="text-sm text-slate-600">
            The 2027 guideline, the latest published, with NIIED’s notice of 2 December 2026 and the universities’ own University Track plans. Dates are on the{' '}
            <Link to="/timeline" className="font-medium text-brand-700 underline underline-offset-2">
              Timeline
            </Link>
            .
          </p>
          {INTERVIEW_OFFICIAL.map((s) => (
            <OfficialBlock key={s.id} title={s.title} year={INTERVIEW_YEAR} requirementIds={s.requirementIds} points={s.points} recordsAfter />
          ))}
          <NotPublishedNotice item={INTERVIEW_NOT_PUBLISHED} title="Not published: the interview itself" />
        </Fold>

        <Fold
          id="india"
          icon="map"
          title="India"
          hint="For Indian citizens on the Embassy Track. Procedures in other countries differ."
          counts={[
            { label: plural(INTERVIEW_INDIA.requirementIds.length + INTERVIEW_INDIA.points.length, 'official point'), tone: 'official' },
            { label: 'Not verified', tone: 'warn' },
          ]}
        >
          <OfficialBlock title="What KEC India published" year={INTERVIEW_YEAR} requirementIds={INTERVIEW_INDIA.requirementIds} points={INTERVIEW_INDIA.points} recordsAfter />
          <NotPublishedNotice item={INTERVIEW_INDIA.notPublished} />
        </Fold>
      </div>

      <section aria-labelledby="practice" className="scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="practice" className="scroll-mt-20 text-lg font-semibold text-slate-900">
            Practice questions and notes
          </h2>
          <TrustBadge trust="platform-guidance" />
        </div>
        <p className="text-sm text-slate-600">Ours, not official questions. Answer each one aloud and mark it when you have practised it.</p>

        <PracticeDeck practised={interview.practised} onPractised={setPractised} />

        <Card as="div">
          <p className="text-sm text-slate-800" aria-live="polite">
            <span className="text-xl font-bold text-slate-900">
              {progress.done} of {progress.total}
            </span>{' '}
            questions practised
          </p>
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }} />
          </span>
          <div className="mt-3">
            <CopyNotes text={notesText} />
          </div>
        </Card>

        <Fold id="how-to-practise" level={3} icon="info" title="How to practise" counts={[{ label: plural(PRACTICE_ADVICE.length, 'tip'), tone: 'advice' }]}>
          <AdviceBlock advice={PRACTICE_ADVICE} title="How to practise" />
        </Fold>

        {PRACTICE_THEMES.map((t) => {
          const done = t.questions.filter((q) => interview.practised[q.id] === true).length
          return (
            <Fold
              key={t.id}
              id={`theme-${t.id}`}
              level={3}
              icon="mic"
              title={t.title}
              hint={t.focus}
              counts={[{ label: `${done} of ${t.questions.length} practised`, tone: done === t.questions.length ? 'advice' : 'neutral' }]}
            >
              <ul className="divide-y divide-slate-100">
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
            </Fold>
          )
        })}
      </section>

      <div className="space-y-3">
        <Fold id="self-review" icon="checkCircle" title="Self-review prompts" hint="Ask yourself these after each practice answer." counts={[{ label: plural(SELF_REVIEW_PROMPTS.length, 'prompt'), tone: 'advice' }]}>
          <TrustBadge trust="platform-guidance" />
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
            {SELF_REVIEW_PROMPTS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Fold>

        <Fold id="checklist" icon="clipboard" title="Preparation checklist" hint="Our list for the days before the interview." counts={[{ label: plural(PREPARATION_CHECKLIST.length, 'tip'), tone: 'advice' }]}>
          <p className="text-sm text-slate-600">
            The official instructions are in{' '}
            <Link to={{ hash: '#official' }} className="font-medium text-brand-700 underline underline-offset-2">
              What the official texts say
            </Link>
            ; the list below is ours.
          </p>
          <AdviceBlock advice={PREPARATION_CHECKLIST} title="Before the interview" />
          <p className="text-sm">
            <Link to="/checklist#interview" className="font-medium text-brand-700 underline underline-offset-2">
              Master Checklist: interview preparation
            </Link>
          </p>
        </Fold>

        <Fold id="experiences" icon="helpCircle" title="Applicant experiences" counts={[{ label: APPLICANT_EXPERIENCES.length ? plural(APPLICANT_EXPERIENCES.length, 'report') : 'None yet' }]}>
          <TrustBadge trust="applicant-experience" />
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
        </Fold>
      </div>

      <NextStep to="/after-selection" label="After selection" description="What selected scholars must do: final choice, documents, invitation letter, visa." />
    </div>
  )
}
