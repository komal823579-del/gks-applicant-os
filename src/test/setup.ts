import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom does not implement scrolling; the layout scrolls on navigation.
Element.prototype.scrollIntoView = function scrollIntoView() {}
window.scrollTo = (() => {}) as typeof window.scrollTo

// The app fetches its large data files by URL (src/content/fetchJson.ts). Under Vitest a `?url`
// import is the file's path in the project (/src/...), so serve those files from disk.
const dataFiles = import.meta.glob<string>('/src/content/data/*.json', { query: '?raw', import: 'default' })
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
  const file = dataFiles[url]
  if (file) return new Response(await file(), { headers: { 'Content-Type': 'application/json' } })
  return realFetch(input, init)
}) as typeof fetch

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})
