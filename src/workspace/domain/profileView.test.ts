import { describe, expect, it } from 'vitest'
import type { Profile as DeviceProfile } from '../../storage/schema'
import { COUNTRY_CODES, countryName, countryOptions } from './countries'
import { emptyProfileFields, PROFILE_FIELDS, profileProblems, type ProfileFields } from './profile'
import { deviceAnswersToCopy, EDITABLE_FIELDS, FIELD_LABELS, filledDetails, valueLabel, withDeviceAnswers } from './profileView'

const device = (p: Partial<DeviceProfile> = {}): DeviceProfile => ({ stage: null, program: null, level: null, track: 'undecided', country: null, ...p })
const profile = (p: Partial<ProfileFields> = {}): ProfileFields => ({ ...emptyProfileFields(), ...p })

describe('countries', () => {
  it('lists the 249 assigned ISO 3166-1 codes, each once, in the stored form', () => {
    expect(COUNTRY_CODES).toHaveLength(249)
    expect(new Set(COUNTRY_CODES).size).toBe(249)
    for (const code of COUNTRY_CODES) expect(code).toMatch(/^[A-Z]{2}$/)
    expect(COUNTRY_CODES).toContain('IN')
    expect(COUNTRY_CODES).toContain('KR')
    expect(COUNTRY_CODES).not.toContain('XK')
  })

  it('names countries in English and sorts the list by name', () => {
    expect(countryName('IN')).toBe('India')
    const labels = countryOptions().map((o) => o.label)
    expect(labels).toHaveLength(249)
    expect([...labels].sort((a, b) => a.localeCompare(b, 'en'))).toEqual(labels)
  })
})

describe('filled details', () => {
  it('counts the 14 editable details and leaves out the app language', () => {
    expect(EDITABLE_FIELDS).toHaveLength(14)
    expect(EDITABLE_FIELDS).not.toContain('preferredLanguage')
    expect(new Set([...EDITABLE_FIELDS, 'preferredLanguage'])).toEqual(new Set(PROFILE_FIELDS))
    for (const key of PROFILE_FIELDS) expect(FIELD_LABELS[key]).toBeTruthy()
  })

  it('reports what is filled and what is missing, with an empty profile as normal', () => {
    expect(filledDetails(profile())).toEqual({ filled: [], missing: [...EDITABLE_FIELDS] })
    const some = filledDetails(profile({ programme: 'gks-u', intendedYear: 2027, preferredLanguage: 'en' }))
    expect(some.filled).toEqual(['programme', 'intendedYear'])
    expect(some.missing).toHaveLength(12)
  })
})

describe('value labels', () => {
  it('names stored values in words', () => {
    const p = profile({ programme: 'gks-g', intendedLevel: 'master', track: 'university', stage: 'documents', citizenshipCountry: 'IN', intendedYear: 2027, intendedMajor: 'Physics' })
    expect(valueLabel('programme', p)).toBe('Graduate (GKS-G)')
    expect(valueLabel('intendedLevel', p)).toBe('Master’s degree')
    expect(valueLabel('track', p)).toBe('University Track')
    expect(valueLabel('stage', p)).toBe('Organizing documents')
    expect(valueLabel('citizenshipCountry', p)).toBe('India')
    expect(valueLabel('intendedYear', p)).toBe('2027 GKS')
    expect(valueLabel('intendedMajor', p)).toBe('Physics')
    expect(valueLabel('residenceCountry', p)).toBeNull()
  })
})

describe('answers saved on this device', () => {
  it('offers nothing when Start Here was never used', () => {
    expect(deviceAnswersToCopy(device(), profile())).toEqual([])
  })

  it('offers every Start Here answer for an empty profile, mapping India to the citizenship IN', () => {
    const answers = deviceAnswersToCopy(device({ stage: 'preparing', program: 'gks-u', level: 'bachelor', track: 'embassy', country: 'IN' }), profile())
    expect(answers.map((a) => [a.field, a.value, a.label])).toEqual([
      ['stage', 'preparing', 'Preparing an application'],
      ['programme', 'gks-u', 'Undergraduate (GKS-U)'],
      ['intendedLevel', 'bachelor', 'Bachelor’s degree'],
      ['track', 'embassy', 'Embassy Track'],
      ['citizenshipCountry', 'IN', 'India'],
    ])
    const filled = withDeviceAnswers(profile(), answers)
    expect(profileProblems(filled)).toEqual([])
    expect(filled).toMatchObject({ stage: 'preparing', programme: 'gks-u', intendedLevel: 'bachelor', track: 'embassy', citizenshipCountry: 'IN' })
    expect(filled.residenceCountry).toBeNull()
  })

  it('does not copy "Another country" or an undecided track', () => {
    expect(deviceAnswersToCopy(device({ country: 'other', track: 'undecided' }), profile())).toEqual([])
  })

  it('never replaces a detail already in the profile', () => {
    const saved = profile({ stage: 'exploring', programme: 'gks-u', intendedLevel: 'associate', track: 'university', citizenshipCountry: 'NP' })
    expect(deviceAnswersToCopy(device({ stage: 'preparing', program: 'gks-u', level: 'bachelor', track: 'embassy', country: 'IN' }), saved)).toEqual([])
  })

  it('copies nothing that would not fit the programme or degree level in the profile', () => {
    // The profile says GKS-G: a GKS-U level from the device does not fit.
    expect(deviceAnswersToCopy(device({ level: 'bachelor' }), profile({ programme: 'gks-g' }))).toEqual([])
    // The profile has a master's level: the device's GKS-U does not fit, and neither does its level (already set).
    expect(deviceAnswersToCopy(device({ program: 'gks-u', level: 'bachelor' }), profile({ intendedLevel: 'master' }))).toEqual([])
    // A level that fits the profile's programme is copied.
    expect(deviceAnswersToCopy(device({ level: 'doctoral' }), profile({ programme: 'gks-g' })).map((a) => a.field)).toEqual(['intendedLevel'])
  })

  it('always gives a profile that passes the profile rules', () => {
    const stages = [null, 'exploring', 'in-korea'] as const
    const programmes = [null, 'gks-u', 'gks-g'] as const
    const levels = [null, 'associate', 'bachelor', 'master', 'doctoral'] as const
    for (const stage of stages)
      for (const program of programmes)
        for (const level of levels)
          for (const savedProgramme of programmes)
            for (const savedLevel of levels) {
              const saved = profile({ stage: null, programme: savedProgramme, intendedLevel: savedLevel })
              if (profileProblems(saved).length > 0) continue
              const d = device({ stage, program, level, track: 'embassy', country: 'IN' })
              expect(profileProblems(withDeviceAnswers(saved, deviceAnswersToCopy(d, saved)))).toEqual([])
            }
  })
})
