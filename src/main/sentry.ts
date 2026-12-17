import { app } from 'electron'
import * as Sentry from '@sentry/electron/main'

declare const SENTRY_ENVIRONMENT: string

export function startSentry() {
  Sentry.init({
    dsn: 'https://3a29f5ab2fe346b899dd843ee895688e@g.superintendent.app/6',
    environment: SENTRY_ENVIRONMENT,
    release: app.getVersion(),
  })
}
