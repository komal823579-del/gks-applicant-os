/**
 * Loads a JSON data file that Vite emits as a static asset (imported with `?url`).
 *
 * The large data files used to be loaded with a dynamic `import()`. Some browsers
 * remember a failed module import, so "Try again" kept failing after a dropped
 * connection (seen in the GitHub Actions Chromium on 13 Dec 2026). A failed fetch
 * can simply be repeated. The service worker precaches these files for offline use.
 */
export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load ${url}: HTTP ${response.status}`)
  return (await response.json()) as T
}
