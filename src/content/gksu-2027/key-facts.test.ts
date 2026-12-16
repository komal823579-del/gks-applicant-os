import { describe, expect, it } from 'vitest'
import { GKSU_2027_REQUIREMENTS } from './requirements'
import { GKSU_KEY_FACTS, KEY_FACTS_SOURCES } from './key-facts'

describe('Key numbers (tiles on GKS 101 and Home)', () => {
  it('quote a verified 2027 GKS-U record word for word, with its sources', () => {
    for (const f of GKSU_KEY_FACTS) {
      const record = GKSU_2027_REQUIREMENTS.find((r) => r.id === f.requirementId)
      expect(record, f.requirementId).toBeDefined()
      expect(record!.description, f.value).toContain(f.quote)
      expect(record!.verification === undefined || ['confirmed', 'confirmed-ko'].includes(record!.verification), f.requirementId).toBe(true)
      for (const s of record!.sourceIds) expect(KEY_FACTS_SOURCES).toContain(s)
      expect(f.quote.replace('One year', '1 year')).toContain(f.value)
    }
  })
})
