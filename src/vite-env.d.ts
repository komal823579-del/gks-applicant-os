/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Firebase settings for the account features (src/workspace/config.ts). Public by design; absent on GitHub Pages. */
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  /** "1" in test builds that use the local Firebase copies (emulators). */
  readonly VITE_FIREBASE_EMULATORS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
