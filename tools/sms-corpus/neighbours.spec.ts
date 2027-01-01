import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PublicMessage } from './labelled-message'
import { readNeighbours, type NeighbourReading } from './neighbours'

// The review's module reaches the database at import; the count calls only its pure spendsIn().
jest.mock('@/services/database/db', () => ({ getDrizzleDb: jest.fn() }))
jest.mock('@/services/database/sms-messages-repository')
jest.mock('@/services/transaction-ingest/find-sure-spends')
jest.mock('@/services/sms-parsing/sms-sync-service', () => ({ SmsSyncService: {} }))

const messages: PublicMessage[] = JSON.parse(readFileSync(join(__dirname, 'public-messages.json'), 'utf8'))

const named = (pairs: NeighbourReading[]) =>
  pairs.map(({ from, to, read }) => `${from.id} → ${to.id}: ${JSON.stringify(read)}`)

describe('a template on the other messages of its group, in the public bank messages', () => {
  let pairs: NeighbourReading[]

  beforeAll(() => {
    pairs = readNeighbours(messages)
    const read = pairs.filter(({ kind, read }) => kind === 'same' && read)
    console.log(`${pairs.length} pairs; of the same bank and kind, ${read.length} read`)
  })

  it('never reads a wrong amount', () => {
    const wrong = pairs.filter(({ to, read }) => read && read.amount !== to.amount)
    expect(named(wrong)).toEqual([])
  })

  it('reads nothing of another bank, or of another kind of message', () => {
    const others = pairs.filter(({ kind }) => kind !== 'same')
    expect(others.length).toBeGreaterThan(0)
    expect(named(others.filter(({ read }) => read))).toEqual([])
  })
})
