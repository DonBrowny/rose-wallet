import type { TransactionType } from '@/db/schema'
import { normalizeSMSTemplate } from './normalize-sms-template'
import { hasStoppedReading } from './stopped-reading'
import { toMatchCandidates, type TriagePattern } from './triage-sms'

// Synthetic messages only: the old words of a UPI debit, and the new ones with a word more.
const oldWords = (amount: string, merchant: string) =>
  `Rs.${amount} debited from a/c **1234 on 15-08-26 to VPA ${merchant} UPI Ref 987654321098. Avl Bal Rs.3,750.25`
const newWords = (amount: string, merchant: string) =>
  oldWords(amount, merchant).replace('debited from', 'debited today from')

function formatOf(id: number, template: string, type: TransactionType = 'debit'): TriagePattern {
  const groupingPattern = normalizeSMSTemplate(template.replace('<AMT>', '480.00').replace('<MERCHANT>', 'shop@upi'))
  return { id, name: String(id), type, status: 'approved', groupingPattern, extractionPattern: template }
}

const inUse = formatOf(1, oldWords('<AMT>', '<MERCHANT>'))
const context = (active: TriagePattern[] = [inUse], rejected: TriagePattern[] = []) => ({
  activeCandidates: toMatchCandidates(active),
  rejectedCandidates: toMatchCandidates(rejected),
})
const three = [newWords('64.00', 'grocer@upi'), newWords('120.00', 'books@upi'), newWords('75.00', 'tea@upi')]

describe('hasStoppedReading', () => {
  it('says nothing after one or two unread messages, and says it after three', () => {
    expect(hasStoppedReading(three.slice(0, 1), context())).toBe(false)
    expect(hasStoppedReading(three.slice(0, 2), context())).toBe(false)
    expect(hasStoppedReading(three, context())).toBe(true)
  })

  it('says nothing when one of the three newest is read, as when a bank sends the old and the new words in turn', () => {
    expect(hasStoppedReading([three[0], oldWords('99.00', 'chai@upi'), three[1]], context())).toBe(false)
    // Only the three newest count.
    expect(hasStoppedReading([...three, oldWords('99.00', 'chai@upi')], context())).toBe(true)
  })

  it('says nothing of three reversals, payments on hold or money in', () => {
    const reversed = three.map((body) => `${body}. This transaction has been reversed`)
    expect(hasStoppedReading(reversed, context())).toBe(false)
    const onHold = three.map((body) => body.replace('debited today', 'on hold today'))
    expect(hasStoppedReading(onHold, context())).toBe(false)
    const moneyIn = three.map((body) => body.replace('debited today from', 'credited today to'))
    expect(hasStoppedReading(moneyIn, context())).toBe(false)
  })

  it('says nothing when another format, in use or in review, reads them', () => {
    const draft = { ...formatOf(2, newWords('<AMT>', '<MERCHANT>')), status: 'needs-review' as const }
    expect(hasStoppedReading(three, context([inUse, draft]))).toBe(false)
    expect(hasStoppedReading(three, context([inUse, { ...draft, status: 'approved' }]))).toBe(false)
  })

  it('says nothing of messages an ignored format holds back', () => {
    expect(hasStoppedReading(three, context([inUse], [formatOf(3, newWords('<AMT>', '<MERCHANT>'))]))).toBe(false)
  })
})
