import { getDrizzleDb } from '@/services/database/db'
import { cleanUpAtStart } from '@/services/screenshots/clean-up-screenshots'
import type { Migration } from './migration-runner'

/** Not a change of old data, but a step of every start. It never fails, so it keeps nobody out of the app. */
export const screenshotCleanUp: Migration = {
  id: 'screenshot-clean-up',
  name: 'Screenshots of expenses that are gone',
  shouldRun: () => true,
  run: () => cleanUpAtStart(getDrizzleDb()),
}
