import {
  getDraftsWithoutMerchantPlace,
  getPatternStatusById,
  getPatterns,
  insertNewPatterns,
  insertPatternSmsLinks,
  updateDraftTemplate,
} from '@/services/database/patterns-repository'
import { getSmsOfPattern, getUnlinkedSms } from '@/services/database/sms-messages-repository'
import type { DistinctPattern } from '@/types/sms/transaction'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { murmurHash32 } from '@/utils/hash/murmur32'
import { storage } from '@/utils/mmkv/storage'
import { setPatternSamplesByName } from '@/utils/mmkv/pattern-samples'
import { normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { toMatchCandidates, triageSms, type TriagePattern } from '@/utils/pattern/triage-sms'
import type { SMSMessage } from 'rose-sms-reader'
import { DRAFT_RULES } from './draft-formats'
import { PatternDiscoveryService } from './pattern-discovery-service'
import { SmsSyncService, type CandidateSms } from './sms-sync-service'

jest.mock('@/services/database/patterns-repository', () => ({
  getPatterns: jest.fn(async () => ({ active: [], rejected: [] })),
  insertNewPatterns: jest.fn(),
  insertPatternSmsLinks: jest.fn(),
  getDraftsWithoutMerchantPlace: jest.fn(async () => []),
  getPatternStatusById: jest.fn(async () => 'needs-review'),
  updateDraftTemplate: jest.fn(),
}))

jest.mock('@/services/database/sms-messages-repository', () => ({
  getUnlinkedSms: jest.fn(),
  getSmsOfPattern: jest.fn(),
}))

jest.mock('@/utils/mmkv/pattern-samples', () => ({
  setPatternSamplesByName: jest.fn(),
}))

jest.mock('./sms-sync-service', () => ({
  SmsSyncService: { syncWithQueue: jest.fn() },
}))

jest.mock('./sms-reader-service', () => ({
  SMSReaderService: {
    createLastNDaysRange: jest.fn(() => ({ startTimestamp: 0, endTimestamp: 100 })),
  },
}))

const mockSync = SmsSyncService.syncWithQueue as jest.Mock
const mockInsert = insertNewPatterns as jest.Mock
const mockSetSamples = setPatternSamplesByName as jest.Mock

let nextId = 1
function makeCandidate(body: string): CandidateSms {
  const sms: SMSMessage = { id: String(nextId++), body, address: 'AD-HDFCBK-T', date: nextId, read: true, type: 1 }
  return { sms, normalized: normalizeSMSTemplate(body), type: 'debit' }
}

/** What the sync found, with none of it linked to a pattern yet. */
function mockCandidates(candidates: CandidateSms[]) {
  mockSync.mockResolvedValue({ extracted: [], candidates, heldBack: [], ignored: 0, totalRead: candidates.length })
  jest.mocked(getUnlinkedSms).mockResolvedValue(
    candidates.map(({ sms }) => ({
      id: Number(sms.id),
      sender: sms.address,
      body: sms.body,
      date: sms.date,
      matchStatus: 'unmatched' as const,
      takenBack: false,
    }))
  )
}

const UPI_BODIES = [
  'Rs.250 debited from a/c **1234 on 15-08-25 to VPA swiggy@icici UPI Ref 987654321098. Avl Bal Rs.3,750.25',
  'Rs.1,500.00 debited from a/c **1234 on 16-08-25 to VPA zomato@hdfc UPI Ref 123456789012. Avl Bal Rs.2,250.25',
  'Rs.99 debited from a/c **1234 on 17-08-25 to VPA blinkit@ybl UPI Ref 555666777888. Avl Bal Rs.2,151.25',
]
const ATM_BODY = 'ATM withdrawal of Rs.2,000 from card **9876 on 18-08-25 at HDFC ATM MG ROAD'

describe('PatternDiscoveryService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockInsert.mockImplementation(async (drafts: DistinctPattern[]) =>
      drafts.map((draft, index) => ({ id: index + 1, name: murmurHash32(draft.groupingTemplate) }))
    )
  })

  it('groups candidates into pattern drafts with proposed templates and samples', async () => {
    mockCandidates([...UPI_BODIES.map(makeCandidate), makeCandidate(ATM_BODY)])

    const result = await PatternDiscoveryService.scan()

    expect(result.formatsFound).toBe(2)
    const drafts = mockInsert.mock.calls[0][0]
    expect(drafts).toHaveLength(2)

    const upiDraft = drafts[0]
    expect(upiDraft.occurrences).toBe(3)
    expect(upiDraft.status).toBe('needs-review')
    expect(upiDraft.template).toContain('<AMT>')
    expect(upiDraft.template).toContain('<MERCHANT>')
    expect(upiDraft.transactions.map((t: { amount: number }) => t.amount)).toEqual([250, 1500, 99])

    expect(mockSetSamples).toHaveBeenCalledWith(murmurHash32(upiDraft.groupingTemplate), upiDraft.transactions)
  })

  it('reconciles a bootstrap miss from the group consensus', async () => {
    const bodies = [
      'Rs.120.00 paid at STORE via UPI on 10-07-26. Avl Bal Rs.4,000.00',
      'Rs.240.00 paid at BAKERY via UPI on 11-07-26. Avl Bal Rs.3,760.00',
      // digit-leading name: the rule-based bootstrap cannot capture this merchant
      'Rs.75.00 paid at 24SEVEN via UPI on 12-07-26. Avl Bal Rs.3,685.00',
    ]
    mockCandidates(bodies.map(makeCandidate))

    const result = await PatternDiscoveryService.scan()

    expect(result.formatsFound).toBe(1)
    const [draft] = mockInsert.mock.calls[0][0]
    expect(draft.transactions.map((t: { amount: number }) => t.amount)).toEqual([120, 240, 75])
    expect(draft.transactions.map((t: { merchantRaw: string }) => t.merchantRaw)).toEqual([
      'STORE',
      'BAKERY',
      '24SEVEN',
    ])
  })

  it('skips candidates where the parser finds no amount', async () => {
    mockCandidates([makeCandidate('debited alert: something happened with your account rs')])

    const result = await PatternDiscoveryService.scan()
    expect(result.formatsFound).toBe(0)
    expect(mockInsert).toHaveBeenCalledWith([])
  })

  it('caps stored samples per pattern at three', async () => {
    const bodies = [
      ...UPI_BODIES,
      'Rs.42 debited from a/c **1234 on 18-08-25 to VPA extra@upi UPI Ref 444555666777. Avl Bal Rs.2,109.25',
    ]
    mockCandidates(bodies.map(makeCandidate))

    await PatternDiscoveryService.scan()
    expect(mockSetSamples.mock.calls[0][1]).toHaveLength(3)
  })

  describe('a stored draft without a place for the merchant (#277)', () => {
    const towards = (amount: string, name: string) =>
      `Rs.${amount} debited from A/c XX1234 on 15-08-26 towards ${name}. Avl Bal Rs.9,750.00 -DEMO BANK`
    const OLD = 'Rs.<AMT> debited from A/c XX1234 on 15-08-26 towards DEMO CAFE. Avl Bal Rs.9,750.00 -DEMO BANK'
    const stored = (bodies: string[]) =>
      bodies.map((body, at) => ({
        id: 100 + at,
        sender: 'AD-HDFCBK-S',
        body,
        date: 1_000 + at,
        matchStatus: 'unmatched' as const,
        takenBack: false,
      }))

    beforeEach(() => {
      storage.remove(MMKV_KEYS.PATTERNS.REDRAFT_TRIED)
      jest.mocked(getPatternStatusById).mockResolvedValue('needs-review')
      mockCandidates([])
      jest
        .mocked(getDraftsWithoutMerchantPlace)
        .mockResolvedValue([{ id: 7, name: 'draft-7', type: 'debit', extractionPattern: OLD, links: 2 }])
    })

    it('gets one at the next scan: its samples first, then its template', async () => {
      storage.set(MMKV_KEYS.PATTERNS.LINK_RULES, 1)
      jest
        .mocked(getSmsOfPattern)
        .mockResolvedValue(stored([towards('250.00', 'DEMO CAFE'), towards('99.00', 'KAVERI')]))

      await PatternDiscoveryService.scan()

      expect(getSmsOfPattern).toHaveBeenCalledWith(7)
      expect(mockSetSamples).toHaveBeenCalledWith(
        'draft-7',
        expect.arrayContaining([
          expect.objectContaining({ smsId: 100, amount: 250, merchantRaw: 'DEMO CAFE' }),
          expect.objectContaining({ smsId: 101, amount: 99, merchantRaw: 'KAVERI' }),
        ])
      )
      expect(updateDraftTemplate).toHaveBeenCalledWith(7, OLD.replace('DEMO CAFE', '<MERCHANT>'))
      // format-links checks the links of its messages again at the next start.
      expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBeUndefined()
      expect(mockSetSamples.mock.invocationCallOrder[0]).toBeLessThan(
        jest.mocked(updateDraftTemplate).mock.invocationCallOrder[0]
      )
    })

    it('stays as it is when its messages give no place', async () => {
      storage.set(MMKV_KEYS.PATTERNS.LINK_RULES, 1)
      jest.mocked(getSmsOfPattern).mockResolvedValue(stored([towards('250.00', 'DEMO CAFE')]))

      await PatternDiscoveryService.scan()

      expect(mockSetSamples).not.toHaveBeenCalled()
      expect(updateDraftTemplate).not.toHaveBeenCalled()
      expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBe(1)
    })

    it('leaves the samples the user tagged when they approved or ignored it while the scan read its messages', async () => {
      jest
        .mocked(getSmsOfPattern)
        .mockResolvedValue(stored([towards('250.00', 'DEMO CAFE'), towards('99.00', 'KAVERI')]))
      jest.mocked(getPatternStatusById).mockResolvedValue('approved')

      await PatternDiscoveryService.scan()

      expect(mockSetSamples).not.toHaveBeenCalled()
      expect(updateDraftTemplate).not.toHaveBeenCalled()
    })

    it('is drafted again only when messages were linked to it since the last try', async () => {
      jest.mocked(getSmsOfPattern).mockResolvedValue(stored([towards('250.00', 'DEMO CAFE')]))
      await PatternDiscoveryService.scan()
      await PatternDiscoveryService.scan()
      expect(getSmsOfPattern).toHaveBeenCalledTimes(1)

      jest
        .mocked(getDraftsWithoutMerchantPlace)
        .mockResolvedValue([{ id: 7, name: 'draft-7', type: 'debit', extractionPattern: OLD, links: 3 }])
      await PatternDiscoveryService.scan()
      expect(getSmsOfPattern).toHaveBeenCalledTimes(2)
    })

    it('is tried again once after a change to the drafting rules, and the map keeps only drafts without a place', async () => {
      jest.mocked(getSmsOfPattern).mockResolvedValue(stored([towards('250.00', 'DEMO CAFE')]))
      // Tried under older rules (#318 stored the map without them), with a draft that has gone since.
      storage.set(MMKV_KEYS.PATTERNS.REDRAFT_TRIED, JSON.stringify({ 'draft-7': 2, 'draft-gone': 4 }))
      await PatternDiscoveryService.scan()
      expect(getSmsOfPattern).toHaveBeenCalledTimes(1)
      expect(JSON.parse(storage.getString(MMKV_KEYS.PATTERNS.REDRAFT_TRIED)!)).toEqual({
        rules: DRAFT_RULES,
        tried: { 'draft-7': 2 },
      })

      await PatternDiscoveryService.scan()
      expect(getSmsOfPattern).toHaveBeenCalledTimes(1)

      storage.set(MMKV_KEYS.PATTERNS.REDRAFT_TRIED, JSON.stringify({ rules: DRAFT_RULES - 1, tried: { 'draft-7': 2 } }))
      await PatternDiscoveryService.scan()
      expect(getSmsOfPattern).toHaveBeenCalledTimes(2)
    })

    it('leaves a draft that fails as it is, and drafts the others and the new messages', async () => {
      jest.mocked(getDraftsWithoutMerchantPlace).mockResolvedValue([
        { id: 6, name: 'draft-6', type: 'debit', extractionPattern: OLD, links: 2 },
        { id: 7, name: 'draft-7', type: 'debit', extractionPattern: OLD, links: 2 },
      ])
      jest
        .mocked(getSmsOfPattern)
        .mockRejectedValueOnce(new Error('cannot read'))
        .mockResolvedValueOnce(stored([towards('250.00', 'DEMO CAFE'), towards('99.00', 'KAVERI')]))
      jest.spyOn(console, 'warn').mockImplementation(() => {})

      await expect(PatternDiscoveryService.scan()).resolves.toEqual({ formatsFound: 0 })

      expect(updateDraftTemplate).toHaveBeenCalledTimes(1)
      expect(updateDraftTemplate).toHaveBeenCalledWith(7, expect.stringContaining('<MERCHANT>'))
    })

    it('is drafted from its messages of its own direction only, and none the user skipped', async () => {
      const [spend, other, skipped] = stored([
        towards('250.00', 'DEMO CAFE'),
        towards('99.00', 'KAVERI').replace('debited from', 'credited to'),
        towards('10.00', 'ZED MART'),
      ])
      jest.mocked(getSmsOfPattern).mockResolvedValue([spend, other, { ...skipped, matchStatus: 'skipped' as const }])

      await PatternDiscoveryService.scan()

      expect(updateDraftTemplate).not.toHaveBeenCalled()
    })
  })

  describe('linking a stored message to its format (#276)', () => {
    // Synthetic: one bank's card spend in two wordings, alike, and neither template reads the other.
    const cardSpend = (verb: 'on' | 'using', amount: string, merchant: string) =>
      `Rs ${amount} spent ${verb} DEMO Bank Card XX1234 at ${merchant} on 14-08-26. Avl Lmt Rs 49,520.00`
    const formatOf = (id: number, groupedBy: string, verb: 'on' | 'using'): TriagePattern => {
      const groupingPattern = normalizeSMSTemplate(groupedBy)
      return {
        id,
        name: murmurHash32(groupingPattern),
        type: 'debit',
        status: 'approved',
        groupingPattern,
        extractionPattern: cardSpend(verb, '<AMT>', '<MERCHANT>'),
      }
    }
    // The first is the more alike to a message of either wording: its message has no tail.
    const spentOn = formatOf(1, cardSpend('on', '250.00', 'BOOK NOOK'), 'on')
    const spentUsing = formatOf(2, `${cardSpend('using', '99.00', 'LEAF')} -DEMO BANK`, 'using')

    beforeEach(() => {
      jest.mocked(getPatterns).mockResolvedValue({ active: [spentOn, spentUsing], rejected: [] } as never)
    })

    const linked = () => jest.mocked(insertPatternSmsLinks).mock.calls[0][0].map(({ patternId }) => patternId)

    it('links a message to the format triage reads it with, not to the most alike one', async () => {
      const message = makeCandidate(cardSpend('using', '480.00', 'BOOK NOOK'))
      mockCandidates([message])

      await PatternDiscoveryService.scan()

      const triaged = triageSms([message.sms], {
        activeCandidates: toMatchCandidates([spentOn, spentUsing]),
        rejectedCandidates: [],
      })
      expect(triaged.extracted.map(({ patternId }) => patternId)).toEqual([2])
      expect(linked()).toEqual([2])
    })

    it('links a message that no alike format reads to the most alike one, and drafts nothing of it', async () => {
      mockCandidates([makeCandidate(`${cardSpend('on', '480.00', 'BOOK NOOK')} has been reversed`)])

      const result = await PatternDiscoveryService.scan()

      expect(linked()).toEqual([1])
      expect(result.formatsFound).toBe(0)
      expect(mockInsert).toHaveBeenCalledWith([])
    })
  })

  describe('linking beside an ignored format (#279)', () => {
    // Synthetic: one bank's UPI payment and its transfer between the user's own accounts, 0.9 alike.
    const upiPayment = (amount: string, vpa: string) =>
      `Rs.${amount} debited from a/c XX0000 on 09-05-26 to VPA ${vpa} UPI Ref 612345678901. -DEMO BANK`
    const ownTransfer = (amount: string, account: string) =>
      `Rs.${amount} debited from a/c XX0000 on 09-05-26 to a/c ${account} UPI Ref 612345678901. -DEMO BANK`
    const formatOf = (id: number, groupedBy: string, template: string, status: 'approved' | 'rejected') => {
      const groupingPattern = normalizeSMSTemplate(groupedBy)
      return {
        id,
        name: murmurHash32(groupingPattern),
        type: 'debit',
        status,
        groupingPattern,
        extractionPattern: template,
      }
    }
    const payment = formatOf(1, upiPayment('480.00', 'a@b'), upiPayment('<AMT>', '<MERCHANT>'), 'approved')
    const transfer = formatOf(2, ownTransfer('5,000.00', 'XX1111'), ownTransfer('<AMT>', '<MERCHANT>'), 'rejected')

    const linked = () =>
      jest.mocked(insertPatternSmsLinks).mock.calls[0][0].map(({ patternId, smsId }) => [smsId, patternId])

    it('links a payment that is only alike to the ignored format to the format that reads it, the transfer to the ignored one', async () => {
      jest.mocked(getPatterns).mockResolvedValue({ active: [payment], rejected: [transfer] } as never)
      const upi = makeCandidate(upiPayment('250.00', 'leafcafe@okhdfc'))
      const own = makeCandidate(ownTransfer('12,000.00', 'XX2222'))
      mockCandidates([upi, own])

      await PatternDiscoveryService.scan()

      expect(linked()).toEqual([
        [Number(upi.sms.id), 1],
        [Number(own.sms.id), 2],
      ])
    })

    it('links no spend that is only alike to the ignored format, and drafts a format of it', async () => {
      jest.mocked(getPatterns).mockResolvedValue({ active: [], rejected: [transfer] } as never)
      mockCandidates(['250.00', '99.00'].map((amount) => makeCandidate(upiPayment(amount, 'leafcafe@okhdfc'))))

      const result = await PatternDiscoveryService.scan()

      expect(jest.mocked(insertPatternSmsLinks).mock.calls[0][0]).toEqual([])
      expect(result.formatsFound).toBe(1)
    })
  })
})
