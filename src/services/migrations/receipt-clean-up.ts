import { getDrizzleDb } from '@/services/database/db'
import { cleanUpReceiptsAtStart } from '@/services/receipts/clean-up-receipts'
import type { Migration } from './migration-runner'

/** As screenshot-clean-up: a step of every start, which never fails. */
export const receiptCleanUp: Migration = {
  id: 'receipt-clean-up',
  name: 'Receipts of expenses that are gone',
  shouldRun: () => true,
  run: () => cleanUpReceiptsAtStart(getDrizzleDb()),
}
