import { defineConfig } from 'vitest/config'

/**
 * Access-rule tests (tests/rules) against the local Firestore emulator. `npm run test:rules` starts the emulator
 * with `firebase emulators:exec` and runs this config. The main `npm test` uses vite.config.ts and runs only src/.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts'],
    // All files share one emulator database and clear it before each test, so they must not run at the same time.
    fileParallelism: false,
    // Each request goes to the emulator; generous limits keep a slow machine from failing a correct test.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
