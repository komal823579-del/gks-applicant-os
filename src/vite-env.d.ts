/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional URL of a feedback form (e.g. a Google Form or GitHub issues page). */
  readonly VITE_FEEDBACK_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
