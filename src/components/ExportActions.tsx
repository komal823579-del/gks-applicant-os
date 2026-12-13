import { useState } from 'react'
import { copyText, downloadText } from './exportText'
import { Icon } from './Icon'
import { Button } from './ui'

/**
 * "Download (.txt)" and "Copy" buttons for text the user wrote or entered,
 * with a short confirmation that screen readers announce.
 */
export function ExportActions({
  what,
  filename,
  getText,
  disabled,
}: {
  /** What is exported, e.g. "Form 2" or "budget"; used in the button names. */
  what: string
  filename: string
  getText: () => string
  disabled?: boolean
}) {
  const [message, setMessage] = useState('')
  const download = () => {
    downloadText(filename, getText())
    setMessage(`Download started: ${filename}`)
  }
  const copy = async () => {
    const ok = await copyText(getText())
    setMessage(ok ? `Copied ${what} to the clipboard.` : 'This browser did not allow copying. Use the download instead.')
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={download} disabled={disabled}>
          <Icon name="download" className="h-4 w-4" />
          Download {what} (.txt)
        </Button>
        <Button variant="secondary" onClick={() => void copy()} disabled={disabled}>
          <Icon name="clipboard" className="h-4 w-4" />
          Copy {what}
        </Button>
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-slate-600">
        {message}
      </p>
    </div>
  )
}
