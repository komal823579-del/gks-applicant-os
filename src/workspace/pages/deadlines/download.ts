import { CALENDAR_MIME_TYPE } from '../../domain/calendarFile'

/**
 * Starts the download of a calendar file made in the browser (D57). Nothing is sent anywhere. A local helper because
 * src/components/exportText.ts saves plain text only, and calendar apps open a file by its type.
 */
export function downloadCalendar(filename: string, text: string): void {
  const blob = new Blob([text], { type: CALENDAR_MIME_TYPE })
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
