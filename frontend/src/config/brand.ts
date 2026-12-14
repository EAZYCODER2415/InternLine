export const BRAND = {
  appName: (import.meta.env.VITE_APP_NAME as string | undefined)?.trim() || 'InternBridge',
  botUsername: (
    (import.meta.env.VITE_BOT_USERNAME as string | undefined)?.trim() || 'internbridge_bot'
  ).replace(/^@/, ''),
  tokenPrefix: (import.meta.env.VITE_TOKEN_PREFIX as string | undefined)?.trim() || 'ib_',
  storageKey: 'internbridge_stage1_cohort_v1',
} as const
