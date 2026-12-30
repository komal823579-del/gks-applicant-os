/**
 * Fingerprints of content entries (D30, D48): the same value always gives the same 8 hexadecimal digits, and any
 * change to it gives new ones. The same approach as `itemHash` in roadmapTemplate.ts (stable text, then FNV-1a), kept
 * here so the Document Guide's fingerprint (`guideHash`, documentSets.ts) doesn't reach into the roadmap's code.
 */

/** Text with object keys sorted, so the same value always gives the same text. Undefined keys count as absent. */
export function stableText(value: unknown): string {
  if (value === undefined || value === null) return 'null'
  if (Array.isArray(value)) return `[${value.map(stableText).join(',')}]`
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableText(record[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** FNV-1a, 32 bits, over the UTF-8 bytes: 8 lower-case hexadecimal digits. */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** A list whose order means nothing, sorted; an empty or missing list counts as none. */
export function sortedOrNull(list: readonly string[] | undefined): string[] | null {
  return list && list.length > 0 ? [...list].sort() : null
}

/** The fingerprint of a value: FNV-1a over its stable text. */
export function fingerprint(value: unknown): string {
  return fnv1a(stableText(value))
}
