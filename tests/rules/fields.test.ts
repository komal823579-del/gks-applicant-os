/**
 * Each profile field's allowed values (docs/phase-2/stage-1-plan.md §5), read from
 * src/workspace/domain/profile.ts so that a change there without the same change in firestore.rules fails here.
 * Every refused case differs from an allowed profile in one field only, and that profile is shown to be allowed
 * first, so the refusal comes from that field.
 */
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type DocumentData, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  ALL_PROFILE_KEYS,
  COUNTRY_CODE_PATTERN,
  CURRENT_EDUCATION,
  DATE_PATTERN,
  GRADUATION_STATUSES,
  LANGUAGES,
  LEVELS,
  LEVELS_BY_PROGRAMME,
  PROGRAMMES,
  STAGES,
  STUDY_LANGUAGES,
  NOTICE_VERSION_PATTERN,
  TEXT_LIMITS,
  TIMEZONE_PATTERN,
  TRACKS,
  YEAR_RANGE,
  type Level,
  type ProfileFields,
} from '../../src/workspace/domain/profile'
import { createThroughRest, FULL_FIELDS, firestoreOf, newProfile, rulesAllow, rulesText, startTestEnvironment } from './helpers'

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

/** Tries to create Alice's profile; true if the rules allowed it. Leaves the database empty for the next try. */
async function create(data: DocumentData): Promise<boolean> {
  const allowed = await rulesAllow(setDoc(doc(alice, 'users', 'alice'), data))
  if (allowed) await env.clearFirestore()
  return allowed
}

/**
 * Creates a profile with one field set (and `others`; every other field null) and expects the rules to allow or
 * refuse it. Before a refusal, the same profile with that field null must be allowed.
 */
async function expectField(field: keyof ProfileFields, value: unknown, allowed: boolean, others: Partial<ProfileFields> = {}) {
  const label = `${field} = ${JSON.stringify(value)}`
  if (!allowed) expect(await create(newProfile({ ...others, [field]: null })), `${label}: the same profile with ${field} null`).toBe(true)
  expect(await create(newProfile({ ...others, [field]: value })), label).toBe(allowed)
}

/** A level's programme, so the level can be tested on its own (LEVELS_BY_PROGRAMME). */
function programmeFor(level: Level) {
  return PROGRAMMES.find((programme) => LEVELS_BY_PROGRAMME[programme].includes(level))
}

const LIST_FIELDS = [
  ['preferredLanguage', LANGUAGES],
  ['programme', PROGRAMMES],
  ['intendedLevel', LEVELS],
  ['currentEducation', CURRENT_EDUCATION],
  ['graduationStatus', GRADUATION_STATUSES],
  ['preferredStudyLanguage', STUDY_LANGUAGES],
  ['stage', STAGES],
  ['track', TRACKS],
] as const satisfies readonly (readonly [keyof ProfileFields, readonly string[]])[]

/** Every value of every list, for testing that one list's values are refused in another field. */
const ALL_LIST_VALUES = [...new Set(LIST_FIELDS.flatMap(([, values]) => values))]

describe('a profile with every field null is the baseline', () => {
  it('is allowed', async () => {
    expect(await create(newProfile())).toBe(true)
  })

  it('with every field filled is allowed', async () => {
    expect(await create(newProfile({ ...FULL_FIELDS }))).toBe(true)
  })
})

describe.each(LIST_FIELDS)('%s', (field, values) => {
  it.each(values)('allows %s', async (value) => {
    const others = field === 'intendedLevel' ? { programme: programmeFor(value as Level) } : {}
    await expectField(field, value, true, others)
  })

  it('refuses values from the other lists', async () => {
    for (const value of ALL_LIST_VALUES.filter((v) => !(values as readonly string[]).includes(v))) await expectField(field, value, false)
  })

  it('refuses near misses: upper case, spaces, empty text', async () => {
    for (const value of values) {
      await expectField(field, value.toUpperCase(), false)
      await expectField(field, ` ${value}`, false)
      await expectField(field, `${value} `, false)
    }
    await expectField(field, '', false)
    await expectField(field, 'unknown', false)
  })

  it('refuses the wrong type', async () => {
    await expectField(field, 1, false)
    await expectField(field, true, false)
    await expectField(field, [values[0]], false)
    await expectField(field, { value: values[0] }, false)
  })
})

describe('intendedLevel must fit the programme (LEVELS_BY_PROGRAMME)', () => {
  const pairs = PROGRAMMES.flatMap((programme) => LEVELS.map((level) => [programme, level] as const))

  it.each(pairs)('%s with %s', async (programme, level) => {
    await expectField('intendedLevel', level, LEVELS_BY_PROGRAMME[programme].includes(level), { programme })
  })

  it('the two named mismatches are refused: gks-u with master, gks-g with bachelor', async () => {
    await expectField('intendedLevel', 'master', false, { programme: 'gks-u' })
    await expectField('intendedLevel', 'bachelor', false, { programme: 'gks-g' })
  })

  it.each(LEVELS)('%s with no programme is allowed', async (level) => {
    await expectField('intendedLevel', level, true, { programme: null })
  })

  it.each(PROGRAMMES)('%s with no level is allowed', async (programme) => {
    await expectField('programme', programme, true, { intendedLevel: null })
  })
})

describe.each([
  ['displayName', TEXT_LIMITS.displayName],
  ['intendedMajor', TEXT_LIMITS.intendedMajor],
] as const)('%s (text, 1 to %i characters)', (field, max) => {
  it('allows the maximum length and refuses one more', async () => {
    await expectField(field, 'a'.repeat(max), true)
    await expectField(field, 'a'.repeat(max + 1), false)
  })

  it('allows one character and refuses the empty text', async () => {
    await expectField(field, 'a', true)
    await expectField(field, '', false)
  })

  it('allows spaces and line breaks inside the text', async () => {
    await expectField(field, 'Asha  Example', true)
    await expectField(field, 'Data\tScience', true)
    await expectField(field, 'Data\nScience', true)
    await expectField(field, 'Data\r\nScience', true)
    await expectField(field, 'Data\u2028Science', true)
  })

  it('refuses a space at the start or the end', async () => {
    await expectField(field, ' Asha', false)
    await expectField(field, 'Asha ', false)
    await expectField(field, '\tAsha', false)
    await expectField(field, 'Asha\n', false)
    await expectField(field, '\u00a0Asha', false)
    await expectField(field, ' ', false)
  })

  it('counts length as JavaScript does (UTF-16 code units)', async () => {
    await expectField(field, 'न'.repeat(max), true)
    await expectField(field, 'न'.repeat(max + 1), false)
    // Each emoji is 2 code units.
    await expectField(field, '😀'.repeat(max / 2), true)
    await expectField(field, `a${'😀'.repeat(max / 2)}`, false)
  })

  it('refuses the wrong type', async () => {
    await expectField(field, 60, false)
    await expectField(field, ['Asha'], false)
  })
})

describe('timezone', () => {
  it.each(['Asia/Kolkata', 'UTC', 'Asia/Seoul', 'America/Argentina/Buenos_Aires', 'Etc/GMT+5', 'Etc/GMT-14', 'a'.repeat(TEXT_LIMITS.timezone)])(
    'allows %s',
    async (value) => {
      await expectField('timezone', value, true)
    },
  )

  it.each([
    ['65 characters', 'a'.repeat(TEXT_LIMITS.timezone + 1)],
    ['Asia/../x', 'Asia/../x'],
    ['a space inside', 'Asia/ Kolkata'],
    ['a space instead of /', 'Asia Kolkata'],
    ['a space at the end', 'Asia/Kolkata '],
    ['a new line at the end', 'Asia/Kolkata\n'],
    ['a leading /', '/Asia/Kolkata'],
    ['a trailing /', 'Asia/'],
    ['three slashes', 'a/b/c/d'],
    ['a digit first', '1Asia/Kolkata'],
    ['empty', ''],
    ['a number', 530],
  ])('refuses %s', async (_label, value) => {
    await expectField('timezone', value, false)
  })
})

describe.each(['citizenshipCountry', 'residenceCountry'] as const)('%s', (field) => {
  it.each(['IN', 'KR', 'NP'])('allows %s', async (value) => {
    await expectField(field, value, true)
  })

  it.each(['in', 'In', 'IND', 'I', '', ' IN', 'IN ', 'IN\n', 'I1', 'ÍN'])('refuses %j', async (value) => {
    await expectField(field, value, false)
  })

  it('refuses the wrong type', async () => {
    await expectField(field, 91, false)
  })
})

describe('intendedYear', () => {
  it.each([YEAR_RANGE.min, 2027, YEAR_RANGE.max])('allows %i', async (value) => {
    await expectField('intendedYear', value, true)
  })

  it.each([
    ['2025', YEAR_RANGE.min - 1],
    ['2041', YEAR_RANGE.max + 1],
    ['2027.5', 2027.5],
    ['"2027" (text)', '2027'],
    ['0', 0],
    ['-2027', -2027],
  ])('refuses %s', async (_label, value) => {
    await expectField('intendedYear', value, false)
  })

  it('refuses a whole year stored as a floating-point number (only a client other than the app could send it)', async () => {
    expect(await createThroughRest('alice', { intendedYear: { doubleValue: 2027 } })).toBe(false)
    expect(await createThroughRest('alice', { intendedYear: { integerValue: '2027' } })).toBe(true)
  })

  it('the range in profile.ts is 2026 to 2040', () => {
    expect(YEAR_RANGE).toEqual({ min: 2026, max: 2040 })
  })
})

describe('preparationStartDate', () => {
  it.each(['2026-12-21', '2027-01-01', '2026-02-28'])('allows %s', async (value) => {
    await expectField('preparationStartDate', value, true)
  })

  it.each(['2026-13-01', '21-12-2026', '2026-1-1', '2026-12-00', '2026-12-32', '2026/12/21', '2026/12-21', '2026-12/21', '2026-12-21T00:00:00Z', ' 2026-12-21', ''])(
    'refuses %j',
    async (value) => {
      await expectField('preparationStartDate', value, false)
    },
  )

  it('refuses the wrong type', async () => {
    await expectField('preparationStartDate', 20261221, false)
  })
})

/**
 * The tests above show that the rules accept every value profile.ts allows. They cannot show that the rules
 * refuse a value profile.ts no longer has, so the lists and patterns written in firestore.rules are also compared
 * with profile.ts as text.
 */
describe('firestore.rules spells out the same lists and patterns as profile.ts', () => {
  const rules = rulesText()
  const quoted = (list: string) => [...list.matchAll(/'([^']*)'/g)].map((m) => m[1])

  it('profileKeys() is ALL_PROFILE_KEYS, in order', () => {
    const list = /function profileKeys\(\) \{\s*return \[([^\]]*)\];/.exec(rules)
    expect(list, 'function profileKeys() in firestore.rules').not.toBeNull()
    expect(quoted(list![1])).toEqual([...ALL_PROFILE_KEYS])
  })

  it.each(LIST_FIELDS)('the list for %s', (field, values) => {
    const lists = [...rules.matchAll(new RegExp(`optionalOneOf\\(d\\.${field},\\s*\\[([^\\]]*)\\]\\)`, 'g'))]
    expect(lists, `optionalOneOf(d.${field}, [...]) in firestore.rules`).toHaveLength(1)
    expect(quoted(lists[0][1])).toEqual([...values])
  })

  /** A JavaScript pattern written for the whole text (^...$), as the rules write it (matches() is whole-string). */
  const asRulesPattern = (pattern: RegExp) => {
    expect(pattern.flags, `${pattern} has no flags`).toBe('')
    expect(pattern.source.startsWith('^') && pattern.source.endsWith('$'), `${pattern} is anchored`).toBe(true)
    return pattern.source.slice(1, -1).replaceAll('\\/', '/')
  }
  const rulesPattern = (fn: string) => {
    const found = new RegExp(`function ${fn}\\b[^{]*\\{\\s*return [^;]*?'([^']*)'`).exec(rules)
    expect(found, `function ${fn} in firestore.rules`).not.toBeNull()
    return found![1]
  }

  it('COUNTRY_CODE_PATTERN', () => {
    expect(rulesPattern('optionalCountry')).toBe(asRulesPattern(COUNTRY_CODE_PATTERN))
  })

  it('TIMEZONE_PATTERN', () => {
    expect(rulesPattern('optionalTimezone')).toBe(asRulesPattern(TIMEZONE_PATTERN))
  })

  it('DATE_PATTERN and NOTICE_VERSION_PATTERN', () => {
    expect(rulesPattern('datePattern')).toBe(asRulesPattern(DATE_PATTERN))
    expect(NOTICE_VERSION_PATTERN).toBe(DATE_PATTERN)
  })
})
