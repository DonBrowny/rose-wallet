import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SMSDataExtractor, type MerchantPlace } from '@/services/sms-parsing/sms-data-extractor-service'
import { isCompletedSpend } from '@/utils/pattern/is-transaction-candidate'
import { countReadings, readMessages, type Count } from './count-reading'
import type { PublicMessage } from './labelled-message'
import { LIMITS } from './limits'
import { compareWithLimits, countTable } from './report'

// The review's module reaches the database at import; the count calls only its pure spendsIn().
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/sms-messages-repository')
jest.mock('@/services/transaction-ingest/find-sure-spends')
jest.mock('@/services/sms-parsing/sms-sync-service', () => ({ SmsSyncService: {} }))

const messages: PublicMessage[] = JSON.parse(readFileSync(join(__dirname, 'public-messages.json'), 'utf8'))

describe('Rose’s reading of the public bank messages', () => {
  let counts: Count[]

  beforeAll(() => {
    counts = countReadings(readMessages(messages))
    console.log(
      countTable(`Rose's reading of ${messages.length} public bank messages (tools/sms-corpus)`, counts, LIMITS)
    )
  })

  it('reads 263 messages of 24 banks, cards and wallets', () => {
    expect(messages).toHaveLength(263)
    expect(new Set(messages.map(({ bank }) => bank)).size).toBe(24)
    expect(new Set(messages.map(({ id }) => id)).size).toBe(messages.length)
  })

  describe('the places where the generic reader finds a merchant since #272', () => {
    const NEW_PLACES: readonly (MerchantPlace | undefined)[] = ['after-date', 'credited', 'slashes', 'info', 'by']
    const named = messages.flatMap((message) =>
      (['expense', 'income'] as const).flatMap((intent) => {
        const fields = SMSDataExtractor.extract(message.body, intent)
        return NEW_PLACES.includes(fields.raw.merchantPlace)
          ? [{ message, intent, merchant: fields.merchant ?? '' }]
          : []
      })
    )

    it('find some', () => {
      expect(named.length).toBeGreaterThan(0)
    })

    it('leave isCompletedSpend() as it answers without the name', () => {
      const changed = named.filter(({ message, merchant }) => {
        return isCompletedSpend(message.body, merchant) !== isCompletedSpend(message.body, '')
      })
      expect(changed.map(({ message }) => message.id)).toEqual([])
    })

    it('give no payment a merchant where the message has none', () => {
      const wrong = named.filter(({ message, intent }) => intent === 'expense' && message.merchant === null)
      expect(wrong.map(({ message }) => message.id)).toEqual([])
    })
  })

  it('is no worse than any limit', () => {
    const { worse } = compareWithLimits(counts, LIMITS)
    if (worse.length) throw new Error(`Worse than the limit:\n${worse.map(({ text }) => text).join('\n')}`)
  })

  it('raises a limit that a count is better than, in the same change', () => {
    const { better } = compareWithLimits(counts, LIMITS)
    if (better.length) throw new Error(`Better than the limit:\n${better.map(({ text }) => text).join('\n')}`)
  })
})
