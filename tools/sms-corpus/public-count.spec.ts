import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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

  it('is no worse than any limit', () => {
    const { worse } = compareWithLimits(counts, LIMITS)
    if (worse.length) throw new Error(`Worse than the limit:\n${worse.map(({ text }) => text).join('\n')}`)
  })

  it('raises a limit that a count is better than, in the same change', () => {
    const { better } = compareWithLimits(counts, LIMITS)
    if (better.length) throw new Error(`Better than the limit:\n${better.map(({ text }) => text).join('\n')}`)
  })
})
