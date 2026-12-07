import { useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { InstallCard } from '../components/InstallCard'
import { Button, Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { getStage } from '../content/stages'
import { useAppData } from '../storage/hooks'
import { MAX_IMPORT_BYTES, parseImportFile, toExportFile, type AppData } from '../storage/schema'
import { getStore } from '../storage/store'

const PROGRAM_LABELS = { 'gks-u': 'Undergraduate (GKS-U)', 'gks-g': 'Graduate (GKS-G)' } as const
const LEVEL_LABELS = { associate: 'Associate degree', bachelor: 'Bachelor’s degree', master: 'Master’s degree', doctoral: 'Doctoral degree' } as const
const COUNTRY_LABELS = { IN: 'India', other: 'Another country' } as const
const TRACK_LABELS = { embassy: 'Embassy Track', university: 'University Track', undecided: 'Not decided' } as const

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Counts of the drafts, notes and expense lines saved, without showing their text. */
function typedSummary(data: AppData): string {
  const parts = [
    [Object.keys(data.writing).length, 'writing section', 'writing sections'],
    [Object.keys(data.interview.notes).length, 'interview note', 'interview notes'],
    [Object.keys(data.expenses.lines).length, 'expense line', 'expense lines'],
  ] as const
  const filled = parts.filter(([n]) => n > 0).map(([n, one, many]) => plural(n, one, many))
  return filled.length ? filled.join(', ') : 'Nothing yet'
}

export function SettingsPage() {
  const data = useAppData()
  const store = getStore()
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const { profile } = data
  const marked = Object.keys(data.checklist).length + Object.keys(data.documents).length + Object.keys(data.roadmap).length

  const exportData = () => {
    const blob = new Blob([JSON.stringify(toExportFile(data), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gks-applicant-os-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    setMessage({ tone: 'good', text: 'Backup file downloaded. It contains only the choices listed above.' })
  }

  const importData = async (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ tone: 'bad', text: 'This file is too large to be a GKS Applicant OS backup.' })
      return
    }
    const result = parseImportFile(await file.text())
    if (!result.ok) {
      setMessage({ tone: 'bad', text: result.error })
      return
    }
    if (!window.confirm('Replace what is saved on this device with the backup?')) return
    store.replace(result.data)
    setMessage({ tone: 'good', text: 'Backup restored.' })
  }

  const eraseAll = () => {
    if (!window.confirm('Delete everything this app has saved on this device? This cannot be undone.')) return
    store.reset()
    setMessage({ tone: 'good', text: 'Everything this app saved on this device has been deleted.' })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Your data and privacy"
        intro="No account, no tracking. What you choose in the app is saved only in this browser on this device."
      />

      <Card>
        <SectionTitle>What is saved on this device</SectionTitle>
        <dl className="divide-y divide-slate-100 text-sm">
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">Your stage</dt>
            <dd className="text-slate-900">{profile.stage ? getStage(profile.stage).title : 'Not chosen'}</dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">Programme</dt>
            <dd className="text-slate-900">{profile.program ? PROGRAM_LABELS[profile.program] : 'Not chosen'}</dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">Degree</dt>
            <dd className="text-slate-900">{profile.level ? LEVEL_LABELS[profile.level] : 'Not chosen'}</dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">Country</dt>
            <dd className="text-slate-900">{profile.country ? COUNTRY_LABELS[profile.country] : 'Not chosen'}</dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">Track</dt>
            <dd className="text-slate-900">{TRACK_LABELS[profile.track]}</dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">Progress marks</dt>
            <dd className="text-slate-900">
              {marked === 0
                ? 'None'
                : `Checklist ${Object.keys(data.checklist).length}, documents ${Object.keys(data.documents).length}, roadmap stages ${Object.keys(data.roadmap).length}`}
            </dd>
          </div>
          <div className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-slate-500">What you typed</dt>
            <dd className="text-slate-900">{typedSummary(data)}</dd>
          </div>
        </dl>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
          <li>Nothing is sent to a server. The app has no account, no analytics and no advertising.</li>
          <li>Answers to the Eligibility Guide, such as your date of birth and grades, are never saved: they disappear when you leave that page.</li>
          <li>Your writing drafts, interview notes and expense estimates stay in this browser too. They are included in a backup file, so keep backups somewhere private.</li>
          <li>Do not type passwords, passport numbers or other sensitive details into the app. It never asks for them, and it has no place to upload documents.</li>
          <li>Clearing your browser’s data also deletes what the app saved. Download a backup if you switch devices.</li>
          <li>The app does not use artificial intelligence. If a later version ever processes personal information with AI, it will say so clearly first.</li>
        </ul>
        {!store.persistent && (
          <div className="mt-3">
            <Callout tone="warn" icon="alert">
              This browser is blocking storage (for example in a private window), so your choices will be lost when you close the tab.
            </Callout>
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle>Backup and delete</SectionTitle>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportData}>
            <Icon name="download" className="h-4 w-4" /> Download backup
          </Button>
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            <Icon name="upload" className="h-4 w-4" /> Restore backup
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Backup file to restore"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void importData(file)
              e.target.value = ''
            }}
          />
          <Button variant="danger" onClick={eraseAll}>
            <Icon name="trash" className="h-4 w-4" /> Delete all saved data
          </Button>
        </div>
        {message && (
          <p role="status" className={message.tone === 'good' ? 'mt-3 text-sm text-emerald-700' : 'mt-3 text-sm text-rose-700'}>
            {message.text}
          </p>
        )}
      </Card>

      <Card>
        <SectionTitle>Install the app</SectionTitle>
        <InstallCard compact />
      </Card>
    </div>
  )
}
