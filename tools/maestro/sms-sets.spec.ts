import { draftPatterns } from '@/services/sms-parsing/draft-patterns'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { isTransactionCandidate } from '@/utils/pattern/is-transaction-candidate'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { isTransactionalSender } from '@/utils/sms/is-transactional-sender'
import * as fs from 'fs'
import * as path from 'path'
import type { TestSms } from '../device-data/device'

// What the flows that get these messages as real SMS rely on: the app's own reading of each set.
const SETS_DIR = path.join(__dirname, '../../.maestro/sms')
const SETS = fs.readdirSync(SETS_DIR).filter((name) => name.endsWith('.json'))
const readSet = (name: string): TestSms[] => JSON.parse(fs.readFileSync(path.join(SETS_DIR, name), 'utf8'))

/** The formats a first scan finds in an inbox with only these messages. */
function formatsIn(messages: readonly TestSms[]) {
  const candidates = messages
    .filter(({ sender }) => isTransactionalSender(sender))
    .flatMap(({ sender, body }, index) => {
      const type = isTransactionCandidate(body)
      const sms = { id: String(index + 1), body, address: sender, date: index + 1, read: true, type: 1 }
      return type ? [{ sms, normalized: normalizeSMSTemplate(body), type }] : []
    })
  return draftPatterns(candidates)
}

describe('the message sets', () => {
  it.each(SETS)('%s has a sender and a body for each message', (name) => {
    for (const { sender, body } of readSet(name)) {
      expect(sender).toMatch(/^\S+$/)
      expect(body.length).toBeGreaterThan(0)
    }
  })
})

describe('two-formats', () => {
  it('comes from a sender the app reads', () => {
    for (const { sender } of readSet('two-formats.json')) expect(isTransactionalSender(sender)).toBe(true)
  })

  // Approve needs no taps in the message.
  it('is two message formats, whose amounts and merchants the app reads', () => {
    const formats = formatsIn(readSet('two-formats.json'))

    expect(formats.map(({ transactions }) => transactions.map((sms) => [sms.amount, sms.merchantRaw]))).toEqual([
      [
        [250, 'demoshop@upi'],
        [99, 'demochai@upi'],
      ],
      [
        [480, 'DEMO CAFE'],
        [1299, 'DEMO BOOKS'],
      ],
    ])
    for (const { transactions } of formats) {
      const built = buildTemplateFromLabels(
        transactions.map(({ body, amount, merchantRaw }) => ({ body, amount, merchant: merchantRaw }))
      )
      expect(built?.accuracy).toBe(1)
    }
  })
})
