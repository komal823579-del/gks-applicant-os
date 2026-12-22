/**
 * The app's own check (profileProblems in src/workspace/domain/profile.ts) and firestore.rules must agree.
 * Above all, whatever the app accepts the rules must accept too, or a person would see a save error for input
 * the form allowed. Each sample is run through both and the answers compared.
 *
 * One known difference: only the app checks that a date exists in the calendar (2026-02-30 has the right form
 * but no such day). The rules language has no date parsing for text, so the rules accept it; see the last test.
 * That difference is safe: the rules are more lenient, so they never refuse what the app accepts.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { emptyProfileFields, profileProblems, type ProfileFields } from '../../src/workspace/domain/profile'
import { FULL_FIELDS, firestoreOf, newProfile, rulesAllow, startTestEnvironment } from './helpers'

let env: RulesTestEnvironment
let alice: Firestore

beforeAll(async () => {
  env = await startTestEnvironment()
  alice = firestoreOf(env.authenticatedContext('alice', { email_verified: true }))
})

beforeEach(async () => {
  await env.clearFirestore()
})

afterAll(async () => {
  await env?.cleanup()
})

/** Profile fields as the form might hold them; invalid samples carry values outside the declared types. */
type Sample = Partial<Record<keyof ProfileFields, unknown>>

function appAccepts(sample: Sample): boolean {
  return profileProblems({ ...emptyProfileFields(), ...sample } as ProfileFields).length === 0
}

async function rulesAccept(sample: Sample): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(doc(alice, 'users', 'alice'), newProfile(sample)))
  if (allowed) await env.clearFirestore()
  return allowed
}

const VALID: [string, Sample][] = [
  ['every field filled', FULL_FIELDS],
  ['a Hindi name', { displayName: 'राम कुमार' }],
  ['a Korean name', { displayName: '김민수' }],
  ['a name with an apostrophe and a hyphen', { displayName: 'Anne O’Neil-Kim' }],
  ['60 Devanagari characters', { displayName: 'नमस्ते'.repeat(10) }],
  ['30 emoji (60 UTF-16 code units)', { displayName: '😀'.repeat(30) }],
  ['58 letters and an emoji (60 UTF-16 code units)', { displayName: `${'a'.repeat(58)}😀` }],
  ['an emoji family sequence', { displayName: '👨‍👩‍👧 family' }],
  ['a combining accent', { displayName: 'Rene\u0301' }],
  ['a control character inside the text', { displayName: 'A\u0001B' }],
  ['line breaks inside the text', { intendedMajor: 'Physics\nChemistry\r\nBiology' }],
  ['a major of 100 characters', { intendedMajor: 'x'.repeat(100) }],
  ['a major with symbols', { intendedMajor: 'Korean Language & Literature (B.A.)' }],
  ['time zone UTC', { timezone: 'UTC' }],
  ['a three-part time zone', { timezone: 'America/Argentina/Buenos_Aires' }],
  ['the first year', { intendedYear: 2026 }],
  ['the last year', { intendedYear: 2040 }],
  ['GKS-U associate', { programme: 'gks-u', intendedLevel: 'associate' }],
  ['a level without a programme', { intendedLevel: 'doctoral' }],
  ['a leap day', { preparationStartDate: '2028-02-29' }],
  ['countries', { citizenshipCountry: 'IN', residenceCountry: 'AE' }],
]

const INVALID: [string, Sample][] = [
  ['an empty name', { displayName: '' }],
  ['a space before the name', { displayName: ' Asha' }],
  ['a no-break space before the name', { displayName: '\u00a0Asha' }],
  ['an ideographic space after the name', { displayName: 'Asha\u3000' }],
  ['a byte-order mark before the name', { displayName: '\ufeffAsha' }],
  ['61 Devanagari characters', { displayName: 'न'.repeat(61) }],
  ['31 emoji (62 UTF-16 code units)', { displayName: '😀'.repeat(31) }],
  ['59 letters and an emoji (60 characters, 61 UTF-16 code units)', { displayName: `${'a'.repeat(59)}😀` }],
  ['a major of 101 characters', { intendedMajor: 'x'.repeat(101) }],
  ['a lower-case country code', { citizenshipCountry: 'in' }],
  ['a three-letter country code', { residenceCountry: 'IND' }],
  ['a time-zone path with ..', { timezone: 'Asia/../x' }],
  ['a time zone of 65 characters', { timezone: 'a'.repeat(65) }],
  ['an unknown language', { preferredLanguage: 'hi' }],
  ['an unknown programme', { programme: 'gks-x' }],
  ['GKS-U master', { programme: 'gks-u', intendedLevel: 'master' }],
  ['GKS-G bachelor', { programme: 'gks-g', intendedLevel: 'bachelor' }],
  ['a year before the range', { intendedYear: 2025 }],
  ['a year after the range', { intendedYear: 2041 }],
  ['a fractional year', { intendedYear: 2027.5 }],
  ['a year as text', { intendedYear: '2027' }],
  ['an unknown education', { currentEducation: 'phd' }],
  ['an unknown graduation status', { graduationStatus: 'dropped' }],
  ['an unknown study language', { preferredStudyLanguage: 'hindi' }],
  ['an unknown stage', { stage: 'done' }],
  ['an unknown track', { track: 'online' }],
  ['month 13', { preparationStartDate: '2026-13-01' }],
  ['a date without leading zeros', { preparationStartDate: '2026-1-1' }],
]

describe('samples the app accepts are accepted by the rules', () => {
  it.each(VALID)('%s', async (_label, sample) => {
    expect(appAccepts(sample)).toBe(true)
    expect(await rulesAccept(sample)).toBe(true)
  })
})

describe('samples the app refuses are refused by the rules', () => {
  it.each(INVALID)('%s', async (_label, sample) => {
    expect(appAccepts(sample)).toBe(false)
    expect(await rulesAccept(sample)).toBe(false)
  })
})

/**
 * Characters at the start or end of a text. The app refuses what JavaScript's trim() removes; the rules refuse
 * the same set. Includes every character up to U+0020 (the rules language's own trim() removes all of them),
 * the other Unicode spaces, and look-alikes that are not spaces.
 */
const EDGE_CODE_POINTS = [
  ...Array.from({ length: 0x21 }, (_, i) => i),
  0x7f, 0x80, 0x85, 0x9f, 0xa0, 0xad, 0x1680, 0x180e,
  ...Array.from({ length: 0x10 }, (_, i) => 0x2000 + i),
  0x2028, 0x2029, 0x202a, 0x202e, 0x202f, 0x205f, 0x2060, 0x3000, 0x3164, 0xfeff, 0xfffd, 0x1f600, 0xe0020,
]

/** What JavaScript's trim() removes (ECMAScript WhiteSpace and LineTerminator), and so what the app refuses. */
const SPACES = [0x9, 0xa, 0xb, 0xc, 0xd, 0x20, 0xa0, 0x1680, ...Array.from({ length: 0xb }, (_, i) => 0x2000 + i), 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff]

const hex = (codePoint: number) => `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`

describe('a character at the start or end of a name: the app and the rules agree', () => {
  it.each(EDGE_CODE_POINTS.map((cp) => [hex(cp), cp] as const))('%s', async (_label, codePoint) => {
    const char = String.fromCodePoint(codePoint)
    const isSpace = SPACES.includes(codePoint)
    for (const displayName of [`${char}Asha`, `Asha${char}`]) {
      expect(appAccepts({ displayName }), `app, ${JSON.stringify(displayName)}`).toBe(!isSpace)
      expect(await rulesAccept({ displayName }), `rules, ${JSON.stringify(displayName)}`).toBe(!isSpace)
    }
  })

  it('a major is checked the same way', async () => {
    for (const intendedMajor of ['\u2003Physics', 'Physics\u0007', 'Physics']) {
      expect(await rulesAccept({ intendedMajor }), JSON.stringify(intendedMajor)).toBe(appAccepts({ intendedMajor }))
    }
  })
})

describe('dates that do not exist in the calendar', () => {
  // Only the app checks the calendar; the rules check the YYYY-MM-DD form only. The rules are more lenient here,
  // which never blocks input the app accepts.
  it.each(['2026-02-30', '2027-02-29', '2026-04-31'])('%s: the app refuses it, the rules accept the form', async (preparationStartDate) => {
    expect(appAccepts({ preparationStartDate })).toBe(false)
    expect(await rulesAccept({ preparationStartDate })).toBe(true)
  })
})

describe('text that Firestore cannot store', () => {
  // Half of a UTF-16 surrogate pair on its own cannot be written as UTF-8, so such a write never reaches the rules.
  // Checked once by hand with this SDK in Node.js: the emulator rejected the request as invalid UTF-8, and the
  // write had still not finished after 5 seconds. The app refuses such text, so the form never sends it. It is
  // not sent to the emulator here, because the write would not finish.
  it.each([
    ['a high surrogate alone at the start', '\ud83dAsha'],
    ['a low surrogate alone at the end', 'Asha\ude00'],
    ['a pair in the wrong order', 'As\ude00\ud83dha'],
  ])('%s: the app refuses it, saying it cannot be saved', (_label, text) => {
    for (const field of ['displayName', 'intendedMajor'] as const) {
      const problems = profileProblems({ ...emptyProfileFields(), [field]: text })
      expect(problems.map((problem) => problem.field)).toEqual([field])
      expect(problems[0].message).toMatch(/can’t be saved/)
    }
  })

  it('a complete pair (an emoji) is accepted by both', async () => {
    expect(appAccepts({ displayName: 'Asha \ud83d\ude00' })).toBe(true)
    expect(await rulesAccept({ displayName: 'Asha \ud83d\ude00' })).toBe(true)
  })
})
