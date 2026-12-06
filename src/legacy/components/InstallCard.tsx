import { useState } from 'react'
import { useInstall } from '../../pwa/usePwa'
import { Icon } from './Icon'
import { Button, Card } from './ui'

export function InstallCard({ onDismiss, compact = false }: { onDismiss?: () => void; compact?: boolean }) {
  const { canPrompt, iosManual, installed, promptInstall } = useInstall()
  const [result, setResult] = useState<string | null>(null)

  if (installed) {
    return compact ? <p className="text-sm text-slate-600">GKS Applicant OS is installed on this device.</p> : null
  }
  if (!canPrompt && !iosManual) {
    return compact ? (
      <p className="text-sm text-slate-600">
        To install, open this site in Chrome, Edge or Samsung Internet (Android/desktop) or Safari (iPhone/iPad) and use the browser’s
        “Install app” or “Add to Home Screen” option.
      </p>
    ) : null
  }

  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon name="phone" />
        </span>
        <div className="flex-1">
          <p className="font-semibold text-slate-900">Install the app</p>
          {iosManual ? (
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              In Safari, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>. It opens full-screen and works offline.
            </p>
          ) : (
            <p className="mt-1 text-sm leading-relaxed text-slate-600">Add it to your home screen. It opens full-screen and works offline.</p>
          )}
        </div>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="grid min-h-10 min-w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Dismiss install suggestion">
            <Icon name="x" className="h-4 w-4" />
          </button>
        )}
      </div>
      {canPrompt && (
        <div className="mt-3">
          <Button
            onClick={async () => {
              const outcome = await promptInstall()
              if (outcome === 'dismissed') setResult('No problem — you can install later from Settings.')
            }}
          >
            Install
          </Button>
          {result && <p className="mt-2 text-sm text-slate-600">{result}</p>}
        </div>
      )}
    </>
  )

  return compact ? <div>{body}</div> : <Card>{body}</Card>
}
