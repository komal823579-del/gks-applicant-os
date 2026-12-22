import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyProfileFields, LEVELS, TEXT_LIMITS, type ProfileFields } from './profile'
import {
  deviceTimeZone,
  fromFormValue,
  isTimeZoneName,
  levelChoices,
  partChanged,
  partProblems,
  PROFILE_PARTS,
  timeZoneLabel,
  timeZoneOptions,
  toFormValues,
  withPartValues,
} from './profileForm'
import { EDITABLE_FIELDS } from './profileView'

const part = (id: string) => PROFILE_PARTS.find((p) => p.id === id)!
const profile = (p: Partial<ProfileFields> = {}): ProfileFields => ({ ...emptyProfileFields(), ...p })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('profile parts', () => {
  it('hold every editable detail exactly once, in the order of the page, and never the app language', () => {
    expect(PROFILE_PARTS.map((p) => p.title)).toEqual(['Your GKS plan', 'Your education', 'About you'])
    const all = PROFILE_PARTS.flatMap((p) => p.fields)
    expect(all).toHaveLength(EDITABLE_FIELDS.length)
    expect([...all].sort()).toEqual([...EDITABLE_FIELDS].sort())
    expect(all).not.toContain('preferredLanguage')
  })
})

describe('form values', () => {
  it('show empty details as empty controls and the GKS year as text', () => {
    const values = toFormValues(profile({ intendedYear: 2027, displayName: 'Alice' }))
    expect(values.intendedYear).toBe('2027')
    expect(values.displayName).toBe('Alice')
    expect(values.programme).toBe('')
    expect(Object.keys(values)).toEqual([...EDITABLE_FIELDS])
  })

  it('trim typed text, store empty controls as “not given”, and turn the year into a number', () => {
    expect(fromFormValue('intendedMajor', '  Physics  ')).toBe('Physics')
    expect(fromFormValue('displayName', '   ')).toBeNull()
    expect(fromFormValue('programme', '')).toBeNull()
    expect(fromFormValue('intendedYear', '2028')).toBe(2028)
    expect(fromFormValue('intendedYear', '')).toBeNull()
    expect(fromFormValue('timezone', 'Asia/Kolkata')).toBe('Asia/Kolkata')
  })

  it('change only one part’s details, keeping every other detail as saved', () => {
    const saved = profile({ displayName: 'Alice', preferredLanguage: 'en', currentEducation: 'secondary' })
    const values = { ...toFormValues(saved), programme: 'gks-u', displayName: 'Typed elsewhere', currentEducation: '' }
    const next = withPartValues(saved, part('plan'), values)
    expect(next).toEqual({ ...saved, programme: 'gks-u' })
    expect(partChanged(saved, part('plan'), values)).toBe(true)
    expect(partChanged(saved, part('education'), toFormValues(saved))).toBe(false)
  })

  it('count only real changes: spaces around saved text are not a change', () => {
    const saved = profile({ intendedMajor: 'Physics' })
    expect(partChanged(saved, part('plan'), { ...toFormValues(saved), intendedMajor: ' Physics ' })).toBe(false)
    expect(partChanged(saved, part('plan'), { ...toFormValues(saved), intendedMajor: '' })).toBe(true)
  })
})

describe('part problems', () => {
  it('list only the part’s own problems, in the order the part shows them', () => {
    const fields = profile({ programme: 'gks-u', intendedLevel: 'master', intendedYear: 1999, displayName: ' x' })
    expect(partProblems(part('plan'), fields).map((p) => p.field)).toEqual(['intendedYear', 'intendedLevel'])
    expect(partProblems(part('about'), fields).map((p) => p.field)).toEqual(['displayName'])
    expect(partProblems(part('education'), fields)).toEqual([])
  })
})

describe('degree level choices', () => {
  it('follow the programme, and keep a level chosen before that doesn’t fit, so it is not cleared silently', () => {
    expect(levelChoices('', '')).toEqual([...LEVELS])
    expect(levelChoices('gks-u', '')).toEqual(['associate', 'bachelor'])
    expect(levelChoices('gks-g', 'master')).toEqual(['master', 'doctoral'])
    expect(levelChoices('gks-g', 'bachelor')).toEqual(['bachelor', 'master', 'doctoral'])
  })
})

describe('time zones', () => {
  it('accept the names the profile can store, UTC included', () => {
    expect(isTimeZoneName('UTC')).toBe(true)
    expect(isTimeZoneName('Asia/Kolkata')).toBe(true)
    expect(isTimeZoneName('America/Argentina/Buenos_Aires')).toBe(true)
    expect(isTimeZoneName('Etc/GMT+5')).toBe(true)
    expect(isTimeZoneName('Not a zone')).toBe(false)
    expect(isTimeZoneName(`A/${'b'.repeat(TEXT_LIMITS.timezone)}`)).toBe(false)
  })

  it('list the browser’s zones with UTC, this device’s zone and the stored one, sorted and without repeats', () => {
    const list = timeZoneOptions('Asia/Calcutta', 'Asia/Kolkata')
    expect(list).toContain('UTC')
    expect(list).toContain('Asia/Kolkata')
    expect(list).toContain('Asia/Calcutta')
    expect(list).toContain('Europe/London')
    expect(new Set(list).size).toBe(list.length)
    expect(list).toEqual([...list].sort())
    expect(list.every(isTimeZoneName)).toBe(true)
  })

  it('still offer UTC, the device’s and the stored zone where the browser has no list', () => {
    vi.spyOn(Intl, 'supportedValuesOf').mockImplementation(() => {
      throw new RangeError('not supported')
    })
    expect(timeZoneOptions('Asia/Seoul', 'Asia/Kolkata')).toEqual(['Asia/Kolkata', 'Asia/Seoul', 'UTC'])
    expect(timeZoneOptions(null, null)).toEqual(['UTC'])
  })

  it('never add a device zone that can’t be stored', () => {
    expect(timeZoneOptions(null, 'bad zone!')).not.toContain('bad zone!')
  })

  it('read this device’s zone, or nothing when the browser doesn’t say', () => {
    expect(deviceTimeZone()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no Intl')
    })
    expect(deviceTimeZone()).toBeNull()
  })

  it('show underscores as spaces', () => {
    expect(timeZoneLabel('America/New_York')).toBe('America/New York')
  })
})
