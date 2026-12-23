import { afterEach, describe, expect, it, vi } from 'vitest'

const SETTINGS = {
  VITE_FIREBASE_API_KEY: 'demo-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-gks-applicant-os.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-gks-applicant-os',
  VITE_FIREBASE_APP_ID: '1:1:web:1',
}

/** nextPath.ts with the account features on, as in the preview build. */
async function load() {
  for (const [name, value] of Object.entries(SETTINGS)) vi.stubEnv(name, value)
  vi.resetModules()
  return import('./nextPath')
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the page to return to after signing in', () => {
  it('accepts pages of the app, with their query and fragment', async () => {
    const { safeNextPath } = await load()
    expect(safeNextPath('/universities/ajou')).toBe('/universities/ajou')
    expect(safeNextPath('/departments?uni=ajou#list')).toBe('/departments?uni=ajou#list')
    expect(safeNextPath('/workspace/roadmap')).toBe('/workspace/roadmap')
    expect(safeNextPath('/workspace/tasks/custom-abcdefghijkl')).toBe('/workspace/tasks/custom-abcdefghijkl')
  })

  it.each([
    null,
    '',
    'universities/ajou',
    '//evil.example/x',
    '/\\evil.example',
    'https://evil.example/',
    'javascript:alert(1)',
    '/\tuniversities',
    '/universities/ajou\n',
    '/no-such-page',
    `/universities/${'a'.repeat(300)}`,
  ])('ignores %j', async (value) => {
    const { safeNextPath } = await load()
    expect(safeNextPath(value)).toBeNull()
  })

  it('builds account links that carry it', async () => {
    const { accountPath } = await load()
    expect(accountPath()).toBe('/account')
    expect(accountPath('/universities/ajou')).toBe('/account?next=%2Funiversities%2Fajou')
    expect(accountPath('/universities/ajou', 'create')).toBe('/account?mode=create&next=%2Funiversities%2Fajou')
    expect(accountPath('//evil.example', 'create')).toBe('/account?mode=create')
  })
})
