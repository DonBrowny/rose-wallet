// After .maestro/screens/sms-known-payment.yaml (#233) on the known-payment seed, which ends with Undo and one more scan:
// each expense is as the seed made it, and the messages of the payment wait for the user.
//   pnpm test:screens sms-known-payment
//   pnpm device:data check known-payment-undone
import type { DatabaseSync } from 'node:sqlite'
import { expectEqual, type Check } from '../check-runner'
import { seedData } from '../seed-types'
import { knownPayment } from '../seeds/known-payment'

export const knownPaymentUndone: Check = {
  name: 'known-payment-undone',
  description: 'After sms-known-payment: every field that the scan filled is blank again, and no link is left.',
  setup: 'run sms-known-payment.yaml',
  run: (db: DatabaseSync) => {
    const rows = (sql: string) =>
      db
        .prepare(sql)
        .all()
        .map((row) => Object.values(row))
    return [
      expectEqual(
        'the expenses, as the seed made them',
        rows(
          'SELECT id, amount, merchant_id, category_id, source, ref_number, sms_id, bank, account, updated_at = created_at FROM transactions ORDER BY id'
        ),
        seedData(knownPayment, new Date()).transactions.map(
          ({ id, amount, merchantId, categoryId, source, reference }) => [
            id,
            amount,
            merchantId,
            categoryId,
            source,
            reference ?? null,
            null,
            null,
            null,
            1,
          ]
        )
      ),
      expectEqual('no link is left', rows('SELECT sms_id FROM scan_links'), []),
      expectEqual(
        'a message was taken back, and those wait',
        rows('SELECT DISTINCT match_status FROM sms_messages WHERE taken_back = 1'),
        [['unmatched']]
      ),
    ]
  },
}
