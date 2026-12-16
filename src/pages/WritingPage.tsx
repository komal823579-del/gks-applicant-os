import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ExportActions } from '../components/ExportActions'
import { localYmd, todayLabel } from '../components/exportText'
import { BlockLabel, CheckedOn, FactList, NotVerifiedNotice, Sources, TrustBadge, YearBadge } from '../components/trust'
import { GksuBasisNotices } from '../components/notices'
import { Fold } from '../components/fold'
import { plural } from '../components/foldCounts'
import { Icon } from '../components/Icon'
import { PageIndex } from '../components/NextStep'
import { Badge, Button, Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { WRITING_ADVICE, WRITING_CHECKED, WRITING_FORMS, WRITING_RULES, type FormTopic, type WritingForm } from '../content/tools/writing'
import { countText, describeCounts, formCounts, formHasText, writingText } from '../domain/writing'
import { useProfile, useWriting } from '../storage/hooks'
import { MAX_DRAFT_CHARS } from '../storage/schema'
import { getStore } from '../storage/store'

/** Typing is saved after this pause, and at once when the text box loses focus. */
const SAVE_DELAY_MS = 500

const linkClass = 'font-medium text-brand-700 underline underline-offset-2'

/**
 * Drafts with a short save delay. What is typed is kept in `pending` until it
 * is saved; leaving the text box, the page or the app saves it at once.
 */
function useDraftEditor() {
  const [saved, saveDraft] = useWriting()
  const [pending, setPending] = useState<Record<string, string>>({})
  const pendingRef = useRef<Record<string, string>>({})
  const timers = useRef(new Map<string, number>())

  const cancel = (id: string) => {
    const t = timers.current.get(id)
    if (t !== undefined) window.clearTimeout(t)
    timers.current.delete(id)
  }

  const commit = useCallback(
    (id: string) => {
      cancel(id)
      if (!(id in pendingRef.current)) return
      const text = pendingRef.current[id]
      const rest = { ...pendingRef.current }
      delete rest[id]
      pendingRef.current = rest
      saveDraft(id, text)
      setPending(rest)
    },
    [saveDraft],
  )

  const change = useCallback(
    (id: string, text: string) => {
      pendingRef.current = { ...pendingRef.current, [id]: text.slice(0, MAX_DRAFT_CHARS) }
      setPending(pendingRef.current)
      cancel(id)
      timers.current.set(
        id,
        window.setTimeout(() => commit(id), SAVE_DELAY_MS),
      )
    },
    [commit],
  )

  const commitAll = useCallback(() => {
    for (const id of Object.keys(pendingRef.current)) commit(id)
  }, [commit])

  /** Deletes the drafts, including anything not saved yet. */
  const clear = useCallback(
    (ids: string[]) => {
      const rest = { ...pendingRef.current }
      for (const id of ids) {
        cancel(id)
        delete rest[id]
        saveDraft(id, '')
      }
      pendingRef.current = rest
      setPending(rest)
    },
    [saveDraft],
  )

  /** The latest text of every topic, saved or not, after saving what is pending. */
  const current = useCallback((): Record<string, string> => {
    const latest = { ...pendingRef.current }
    commitAll()
    return { ...saved, ...latest }
  }, [commitAll, saved])

  useEffect(() => {
    const onHide = () => commitAll()
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onHide)
      // Leaving the page: save what was typed.
      commitAll()
    }
  }, [commitAll])

  return { texts: { ...saved, ...pending }, pending, change, commit, clear, current }
}

function saveStatus(saving: boolean, hasText: boolean, persistent: boolean): string {
  if (saving) return 'Saving…'
  if (!hasText) return ''
  return persistent ? 'Saved on this device' : 'Not saved: this browser blocks storage'
}

function TopicEditor({
  topic,
  text,
  saving,
  persistent,
  onChange,
  onBlur,
}: {
  topic: FormTopic
  text: string
  saving: boolean
  persistent: boolean
  onChange: (text: string) => void
  onBlur: () => void
}) {
  const fieldId = `draft-${topic.id}`
  const counts = countText(text)
  const nearLimit = text.length > MAX_DRAFT_CHARS * 0.9
  return (
    <div id={topic.id} className="scroll-mt-20 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-semibold text-slate-900">{topic.title}</h3>
      {topic.printed !== topic.title && (
        <p className="mt-1 text-sm text-slate-600">
          Printed on the form: <q>{topic.printed}</q>
        </p>
      )}
      {topic.flag && (
        <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-amber-900">
          <Badge tone="warn">Misprint in the form</Badge>
          {topic.flag}
        </p>
      )}
      <div className="mt-2 rounded-xl bg-emerald-50/60 p-3 ring-1 ring-inset ring-emerald-100">
        <div className="mb-1 flex flex-wrap items-center gap-1">
          <TrustBadge trust="platform-guidance" />
          <span className="text-xs font-medium text-slate-600">Our prompts, not NIIED’s questions</span>
        </div>
        <ul className="space-y-1 text-sm leading-relaxed text-slate-700">
          {topic.prompts.map((p) => (
            <li key={p.question}>
              <span className="font-medium text-slate-900">{p.topic}:</span> {p.question}
            </li>
          ))}
        </ul>
      </div>
      <label htmlFor={fieldId} className="mt-3 block text-sm font-medium text-slate-800">
        Your draft <span className="sr-only">for “{topic.title}”</span>
      </label>
      <textarea
        id={fieldId}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        rows={7}
        maxLength={MAX_DRAFT_CHARS}
        spellCheck
        aria-describedby={`${fieldId}-count`}
        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base leading-relaxed text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
      />
      <p id={`${fieldId}-count`} className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-slate-600">
        <span>
          {describeCounts(counts)}
          {nearLimit && ` (this box keeps at most ${MAX_DRAFT_CHARS.toLocaleString('en-GB')} characters)`}
        </span>
        <span>{saveStatus(saving, text.trim() !== '', persistent)}</span>
      </p>
    </div>
  )
}

function FormSection({
  form,
  texts,
  pending,
  persistent,
  onChange,
  onBlur,
  onClear,
  getText,
}: {
  form: WritingForm
  texts: Record<string, string>
  pending: Record<string, string>
  persistent: boolean
  onChange: (id: string, text: string) => void
  onBlur: (id: string) => void
  onClear: () => void
  getText: () => string
}) {
  const counts = formCounts(form, texts)
  const saving = form.topics.some((t) => t.id in pending)
  const hasText = formHasText(form, texts)
  const slug = form.id === 'ps' ? 'personal-statement' : 'study-plan'
  return (
    <Card>
      <SectionTitle id={`form-${form.number}`}>
        {form.name} (Form {form.number})
      </SectionTitle>
      <BlockLabel trust="official" year="2027 GKS-U" />
      <details className="group/printed rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 ring-1 ring-inset ring-slate-200">
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 font-medium text-slate-800 [&::-webkit-details-marker]:hidden">
          The form’s own wording
          <Icon name="chevronDown" className="h-4 w-4 shrink-0 transition group-open/printed:rotate-180" />
        </summary>
        <p className="mt-1 text-xs font-medium text-slate-600">As printed on the form. The Embassy Track and University Track forms are the same.</p>
        <p className="mt-1 font-semibold">{form.printedTitle}</p>
        <p>{form.instructions}</p>
        <p className="mt-1">{form.lead}</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {form.topics.map((t) => (
            <li key={t.id}>{t.printed}</li>
          ))}
        </ul>
        <details className="mt-2">
          <summary className="min-h-8 cursor-pointer text-slate-600">Supporting documents note on the form</summary>
          <ul className="mt-1 space-y-0.5">
            {form.supportingNote.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="mt-1">
            <Link to="/documents/awards" className={linkClass}>
              Document Guide: Awards and other certificates (No. 17)
            </Link>
          </p>
        </details>
        <Sources ids={['S7']} />
        <p className="mt-1">
          <Link to={`/documents/${form.documentId}`} className={linkClass}>
            Document Guide: {form.name} (Form {form.number})
          </Link>
        </p>
      </details>

      <div className="mt-4 space-y-5">
        {form.topics.map((t) => (
          <TopicEditor
            key={t.id}
            topic={t}
            text={texts[t.id] ?? ''}
            saving={t.id in pending}
            persistent={persistent}
            onChange={(text) => onChange(t.id, text)}
            onBlur={() => onBlur(t.id)}
          />
        ))}
      </div>

      <div className="mt-5 rounded-xl bg-brand-50 p-3 text-sm text-brand-900 ring-1 ring-inset ring-brand-200">
        <p className="font-semibold">
          Form {form.number} in total: {describeCounts(counts)}
        </p>
        <p className="mt-0.5">Official limit: at most three pages. The app does not convert words into pages.</p>
        <p className="mt-0.5 text-xs">{saveStatus(saving, hasText, persistent) || 'Nothing written yet'}</p>
      </div>
      <div className="mt-3 space-y-1">
        <ExportActions what={`Form ${form.number}`} filename={`gks-${slug}-${localYmd()}.txt`} getText={getText} />
        <Button variant="danger" onClick={onClear} disabled={!hasText}>
          Clear Form {form.number}
        </Button>
      </div>
    </Card>
  )
}

export function WritingPage() {
  const [profile] = useProfile()
  const editor = useDraftEditor()
  const persistent = getStore().persistent

  const clearForm = (form: WritingForm) => {
    const ok = window.confirm(
      `Clear your ${form.name} (Form ${form.number})? This deletes the text of all its topics from this device and cannot be undone.`,
    )
    if (ok) editor.clear(form.topics.map((t) => t.id))
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Writing workspace"
        intro="Draft your Personal Statement (Form 2) and Study Plan (Form 3) under the topics printed on the forms. Saved only on this device."
        meta={
          <>
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={WRITING_CHECKED} />
          </>
        }
      />

      {!persistent && (
        <Callout tone="warn" icon="alert" title="Your drafts are not being saved">
          This browser is blocking storage (for example in a private window), so your text will be lost when you close the tab. Download or copy it before
          you leave.
        </Callout>
      )}

      <GksuBasisNotices
        program={profile.program}
        subject="workspace"
        before={[
          {
            key: 'true',
            title: 'Write only what is true',
            children: (
              <>
                <p>
                  Describe only what you have really studied, done and achieved. Do not invent or exaggerate experiences, awards or results. You sign each form by
                  hand, and supporting documents are meant to prove the activities you describe.
                </p>
                <p className="mt-1">This app has no AI. It does not write, rewrite or check your text, and nothing you type leaves this device unless you download or copy it.</p>
              </>
            ),
          },
        ]}
      />

      <PageIndex
        items={[
          { id: 'official-rules', label: 'Official rules' },
          { id: 'form-2', label: 'Personal Statement' },
          { id: 'form-3', label: 'Study Plan' },
          { id: 'export', label: 'Export both' },
        ]}
      />

      <div className="space-y-3">
        <Fold id="official-rules" icon="scale" title="Official rules for Forms 2 and 3" hint="Language, length, handwriting and signatures." counts={[{ label: plural(WRITING_RULES.length, 'official point'), tone: 'official' }, { label: 'Not verified', tone: 'warn' }]}>
          <BlockLabel trust="official" year="2027 GKS-U" />
          <FactList facts={WRITING_RULES} />
          <NotVerifiedNotice title="Not stated: length in the online system and layout">
            The guideline and the forms give the limit in pages only. They do not say how much text the Study in Korea online form takes, or whether a university
            asks for a particular layout. Ask the embassy (Embassy Track) or your university (University Track).{' '}
            <Link to="/contacts#india" className="font-medium underline underline-offset-2">
              Contacts
            </Link>
          </NotVerifiedNotice>
        </Fold>

        <Fold id="how-to-use" icon="info" title="How to use this workspace" counts={[{ label: plural(WRITING_ADVICE.length, 'tip'), tone: 'advice' }]}>
          <BlockLabel trust="platform-guidance" />
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
            {WRITING_ADVICE.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Fold>
      </div>

      {WRITING_FORMS.map((form) => (
        <FormSection
          key={form.id}
          form={form}
          texts={editor.texts}
          pending={editor.pending}
          persistent={persistent}
          onChange={editor.change}
          onBlur={editor.commit}
          onClear={() => clearForm(form)}
          getText={() => writingText(editor.current(), todayLabel(), [form])}
        />
      ))}

      <Card>
        <SectionTitle id="export">Export both forms</SectionTitle>
        <p className="mb-3 text-sm text-slate-600">One text file with your Personal Statement and Study Plan, each topic under the line printed on the form.</p>
        <ExportActions what="both forms" filename={`gks-writing-${localYmd()}.txt`} getText={() => writingText(editor.current(), todayLabel())} />
      </Card>
    </div>
  )
}
