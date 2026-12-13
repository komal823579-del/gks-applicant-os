import { formatDay } from '../domain/dates'

/** Helpers for exporting what the user typed as plain text (download or clipboard). Nothing is sent anywhere. */

/** Starts a download of `text` as a UTF-8 .txt file. */
export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Some mobile browsers start the download only after the click returns.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Copies `text` to the clipboard. False when the browser does not allow it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Today's date on this device as YYYY-MM-DD, for file names. */
export function localYmd(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Today's date on this device, written out ("13 December 2026"), for the top of an export. */
export function todayLabel(now: Date = new Date()): string {
  return formatDay(localYmd(now), 'en-GB')
}
