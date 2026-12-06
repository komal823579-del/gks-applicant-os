import { useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { InstallCard } from '../components/InstallCard'
import { Button, Callout, Card, PageHeader, Segmented, SectionTitle } from '../components/ui'
import { CURRENT_CYCLE_BY_PROGRAM } from '../content/cycles'
import type { ProgramId, TrackId } from '../content/types'
import { useAppData, useProfile } from '../../storage/hooks'
import { parseImportFile, toExportFile } from '../../storage/schema'
import { getStore } from '../../storage/store'

export function SettingsPage() {
  const data = useAppData()
  const [profile, setProfile] = useProfile()
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const store = getStore()
  const cycle = profile.program ? CURRENT_CYCLE_BY_PROGRAM[profile.program] : null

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
    setMessage({ tone: 'good', text: 'Backup file downloaded.' })
  }

  const importData = async (file: File) => {
    const result = parseImportFile(await file.text())
    if (!result.ok) {
      setMessage({ tone: 'bad', text: result.error })
      return
    }
    if (!window.confirm('Replace the progress on this device with the backup?')) return
    store.replace(result.data)
    setMessage({ tone: 'good', text: 'Backup restored.' })
  }

  const eraseAll = () => {
    if (!window.confirm('Erase your profile and all progress from this device? This cannot be undone.')) return
    store.reset()
    setMessage({ tone: 'good', text: 'All data erased from this device.' })
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" />

      <Card>
        <SectionTitle>Your application</SectionTitle>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Program</p>
            <Segmented<ProgramId | ''>
              label="Program"
              value={profile.program ?? ''}
              onChange={(v) => v && setProfile({ program: v })}
              options={[
                { value: 'gks-u', label: 'Undergraduate (GKS-U)' },
                { value: 'gks-g', label: 'Graduate (GKS-G)' },
              ]}
            />
          </div>
          {cycle && (
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Level</p>
              <Segmented<string>
                label="Level"
                value={profile.levelId ?? ''}
                onChange={(v) => setProfile({ levelId: v })}
                options={cycle.levels.map((l) => ({ value: l.id, label: l.label }))}
              />
            </div>
          )}
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Track</p>
            <Segmented<TrackId | 'undecided'>
              label="Track"
              value={profile.track}
              onChange={(v) => setProfile({ track: v })}
              options={[
                { value: 'undecided', label: 'Not decided' },
                { value: 'embassy', label: 'Embassy Track' },
                { value: 'university', label: 'University Track' },
              ]}
            />
            <p className="mt-2 text-sm text-slate-500">The track filters your timeline. Compare the tracks under More → Tracks & universities.</p>
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle>Install</SectionTitle>
        <InstallCard compact />
      </Card>

      <Card>
        <SectionTitle>Your data</SectionTitle>
        <p className="text-sm leading-relaxed text-slate-600">
          Your profile and progress are stored only in this browser on this device. Nothing is sent to a server, and eligibility answers are never
          saved. Clearing your browser data also erases them, so download a backup if you switch devices.
        </p>
        {!store.persistent && (
          <div className="mt-3">
            <Callout tone="warn" icon="alert">
              This browser is blocking storage (for example in a private window), so progress will be lost when you close the tab.
            </Callout>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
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
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void importData(file)
              e.target.value = ''
            }}
          />
          <Button variant="danger" onClick={eraseAll}>
            Erase all data
          </Button>
        </div>
        {message && (
          <p role="status" className={message.tone === 'good' ? 'mt-3 text-sm text-emerald-700' : 'mt-3 text-sm text-rose-700'}>
            {message.text}
          </p>
        )}
      </Card>
    </div>
  )
}
