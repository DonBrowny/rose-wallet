import {
  PATTERN_STATUS,
  patterns,
  patternSmsGroup,
  SMS_MATCH_STATUS,
  smsMessages,
  TRANSACTION_TYPE,
  type NewPattern,
  type NewSmsMessage,
  type Pattern,
} from '@/db/schema'
import { insertNewPatterns } from '@/services/database/patterns-repository'
import type { ReviewTxn } from '@/types/sms-parsing'
import type { DistinctPattern } from '@/types/sms/transaction'
import { murmurHash32 } from '@/utils/hash/murmur32'
import {
  deletePatternSamplesByName,
  getPatternSamplesByName,
  setPatternSamplesByName,
} from '@/utils/mmkv/pattern-samples'
import { bigrams } from '@/utils/pattern/bigrams'
import { buildTemplateFromLabels } from '@/utils/pattern/build-template-from-labels'
import { matchPattern } from '@/utils/pattern/match-pattern'
import { formatDirection } from '@/utils/pattern/format-direction'
import { toMatchCandidates, triageSms } from '@/utils/pattern/triage-sms'
import { NORMALIZER_VERSION, normalizeSMSTemplate } from '@/utils/pattern/normalize-sms-template'
import { openLocalSqliteDb, removeDbFile, tempDbPath, type LocalSqliteDb } from '@/test-utils/local-sqlite-db'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { encryptText, setEncryptionSecret } from '@/utils/crypto/secure-text'
import { eq } from 'drizzle-orm'
import { turnFormatDirections } from './format-direction-migration'
import { recomputeStaleGroupingPatterns, winningFormat } from './normalizer-recompute-migration'

jest.mock('react-native-quick-crypto', () => jest.requireActual('react-native-quick-crypto/jest'))

jest.mock('@/utils/mmkv/pattern-samples', () => ({
  getPatternSamplesByName: jest.fn(),
  setPatternSamplesByName: jest.fn(),
  deletePatternSamplesByName: jest.fn(),
}))

// Lets the real insertNewPatterns run against the injected libsql test DB
// (the continuity tests exercise the actual discovery conflict path, not a mock).
let mockDb: LocalSqliteDb['db'] | undefined
jest.mock('@/services/database/db', () => ({
  getDrizzleDb: () => mockDb,
}))

const mockGetSamples = getPatternSamplesByName as jest.Mock
const mockSetSamples = setPatternSamplesByName as jest.Mock
const mockDeleteSamples = deletePatternSamplesByName as jest.Mock

// Real SMS bodies, re-normalized by the CURRENT normalizer — never hand-computed, so
// the test can't drift from what normalizeSMSTemplate actually produces.
const CURRENT_BODIES = [
  'Rs.100 debited from a/c XX1234 for amazon',
  'Rs.250 debited from a/c XX5678 for amazon',
  'Rs.999 debited from a/c XX9999 for amazon',
]
const CURRENT_TEMPLATE = normalizeSMSTemplate(CURRENT_BODIES[0])
const CURRENT_NAME = murmurHash32(CURRENT_TEMPLATE)

function makeSample(overrides: Partial<ReviewTxn> = {}): ReviewTxn {
  return {
    smsId: 1,
    amount: 100,
    type: TRANSACTION_TYPE.Debit,
    merchantRaw: 'amazon',
    date: new Date('2026-04-01T00:00:00Z').getTime(),
    sender: 'VM-TESTBK',
    body: CURRENT_BODIES[0],
    ...overrides,
  }
}

describe('recomputeStaleGroupingPatterns', () => {
  let client: LocalSqliteDb['client']
  let db: LocalSqliteDb['db']
  let dbFile: string
  let sampleStore: Record<string, ReviewTxn[]>

  beforeEach(async () => {
    jest.clearAllMocks()
    storage.clearAll()
    setEncryptionSecret('test-secret')
    sampleStore = {}
    mockGetSamples.mockImplementation((name: string) => sampleStore[name] ?? [])
    mockSetSamples.mockImplementation((name: string, samples: ReviewTxn[]) => {
      sampleStore[name] = samples
    })
    mockDeleteSamples.mockImplementation((name: string) => {
      delete sampleStore[name]
    })

    dbFile = tempDbPath()
    const created = await openLocalSqliteDb(dbFile)
    client = created.client
    db = created.db
    mockDb = db
  })

  afterEach(() => {
    client.close()
    removeDbFile(dbFile)
  })

  async function insertPattern(overrides: Partial<NewPattern> = {}) {
    const base: NewPattern = {
      name: 'legacy-name',
      groupingPattern: '<CUR><AMT>00.00 legacy template',
      extractionPattern: 'template',
      normalizerVersion: 1,
      type: TRANSACTION_TYPE.Debit,
      status: PATTERN_STATUS.NeedsReview,
      isActive: true,
      usageCount: 0,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      ...overrides,
    }
    const [row] = await db.insert(patterns).values(base).returning()
    return row
  }

  async function insertSms(overrides: Partial<NewSmsMessage> = {}) {
    const base: NewSmsMessage = {
      sender: 'VM-TESTBK',
      body: 'test sms body',
      dateTime: new Date('2026-01-01T00:00:00Z'),
      ...overrides,
    }
    const [row] = await db.insert(smsMessages).values(base).returning()
    return row
  }

  async function insertLink(patternId: number, smsId: number) {
    const [row] = await db.insert(patternSmsGroup).values({ patternId, smsId, confidence: 1 }).returning()
    return row
  }

  async function allRows() {
    return db.select().from(patterns)
  }

  async function linksFor(patternId: number) {
    return db.select().from(patternSmsGroup).where(eq(patternSmsGroup.patternId, patternId))
  }

  it('renames a stale row with samples, restamps it, and re-keys MMKV', async () => {
    const row = await insertPattern({
      name: 'legacy-name-rename',
      groupingPattern: '<CUR><AMT>00.00 legacy from a/c <NUM> amazon',
      status: PATTERN_STATUS.Approved,
    })
    sampleStore['legacy-name-rename'] = CURRENT_BODIES.map((body) => makeSample({ body }))

    const summary = await recomputeStaleGroupingPatterns(db)

    expect(summary).toEqual({ recomputed: 1, merged: 0, deleted: 0, stampedOnly: 0 })

    const [updated] = await db.select().from(patterns).where(eq(patterns.id, row.id))
    expect(updated.name).toBe(CURRENT_NAME)
    expect(updated.groupingPattern).toBe(CURRENT_TEMPLATE)
    expect(updated.normalizerVersion).toBe(NORMALIZER_VERSION)

    expect(sampleStore['legacy-name-rename']).toBeUndefined()
    expect(sampleStore[CURRENT_NAME]).toHaveLength(3)
  })

  it('merges two stale rows whose samples now normalize identically', async () => {
    const rowA = await insertPattern({
      name: 'legacy-a',
      groupingPattern: '<CUR><AMT>00.00 legacy a',
      status: PATTERN_STATUS.Rejected,
      usageCount: 5,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-10T00:00:00Z'),
    })
    const rowB = await insertPattern({
      name: 'legacy-b',
      groupingPattern: '<CUR> <AMT> legacy b variant',
      status: PATTERN_STATUS.Rejected,
      usageCount: 2,
      createdAt: new Date('2026-01-05T00:00:00Z'),
      updatedAt: new Date('2026-01-20T00:00:00Z'), // later than A, of the same kind — B wins
    })
    const sms201 = await insertSms()
    const sms202 = await insertSms()
    const sms203 = await insertSms()

    sampleStore['legacy-a'] = [
      makeSample({ body: CURRENT_BODIES[0], smsId: sms201.id }),
      makeSample({ body: CURRENT_BODIES[1], smsId: sms202.id }),
    ]
    sampleStore['legacy-b'] = [
      makeSample({ body: CURRENT_BODIES[1], smsId: sms202.id }),
      makeSample({ body: CURRENT_BODIES[0], smsId: sms203.id }),
    ]

    // Link-level overlap on sms203 — must
    // dedupe after repoint too.
    await insertLink(rowA.id, sms201.id)
    await insertLink(rowA.id, sms203.id)
    await insertLink(rowB.id, sms202.id)
    await insertLink(rowB.id, sms203.id)

    const summary = await recomputeStaleGroupingPatterns(db)

    // rowA is processed first and claims the converged name via a rename (neither row
    // started out named that); rowB then collides into it and merges.
    expect(summary).toEqual({ recomputed: 1, merged: 1, deleted: 0, stampedOnly: 0 })

    const rows = await allRows()
    expect(rows).toHaveLength(1)
    const survivor = rows[0]
    expect(survivor.name).toBe(CURRENT_NAME)
    expect(survivor.status).toBe(PATTERN_STATUS.Rejected) // B's: both ignored, B.updatedAt is later
    expect(survivor.usageCount).toBe(7) // 5 + 2
    expect(survivor.createdAt.getTime()).toBe(new Date('2026-01-01T00:00:00Z').getTime()) // earliest of the two
    expect(survivor.normalizerVersion).toBe(NORMALIZER_VERSION)

    expect(sampleStore['legacy-a']).toBeUndefined()
    expect(sampleStore['legacy-b']).toBeUndefined()
    // The examples go with the status: B's, not a union (#273).
    expect(sampleStore[CURRENT_NAME].map((s) => s.smsId)).toEqual([sms202.id, sms203.id])

    const links = await linksFor(survivor.id)
    const smsIds = links.map((l) => l.smsId).sort((a, b) => a - b)
    expect(smsIds).toEqual([sms201.id, sms202.id, sms203.id].sort((a, b) => a - b)) // 203 deduped, not doubled
  })

  it("preserves a merge survivor's accumulated state across a 3-way collision within one sweep", async () => {
    // Processing order (ascending id) matters here: B and C must merge into A's slot
    // BEFORE A itself is reprocessed, so A's own pass is the one at risk of resetting
    // the map to its stale pre-sweep usageCount and silently dropping B's and C's
    // contributions — a loss only D's later merge would actually surface.
    await insertPattern({
      name: 'legacy-b-3way',
      groupingPattern: '<CUR><AMT>00.00 legacy b 3way',
      usageCount: 10,
    })
    await insertPattern({
      name: 'legacy-c-3way',
      groupingPattern: '<CUR> <AMT> legacy c 3way',
      usageCount: 100,
    })
    // Already current-format but stale only from the pre-fix stamping gap, so its own
    // recompute is a no-op rename onto its own name — exactly the shape that risks
    // re-seeding the running survivor state instead of preserving it.
    const rowA = await insertPattern({
      name: CURRENT_NAME,
      groupingPattern: CURRENT_TEMPLATE,
      usageCount: 1,
    })
    await insertPattern({
      name: 'legacy-d-3way',
      groupingPattern: '<CUR><AMT>00.00 legacy d 3way',
      usageCount: 1000,
    })

    sampleStore['legacy-b-3way'] = [makeSample({ body: CURRENT_BODIES[0], smsId: 901 })]
    sampleStore['legacy-c-3way'] = [makeSample({ body: CURRENT_BODIES[1], smsId: 902 })]
    sampleStore[CURRENT_NAME] = [makeSample({ body: CURRENT_BODIES[2], smsId: 903 })]
    sampleStore['legacy-d-3way'] = [makeSample({ body: CURRENT_BODIES[0], smsId: 904 })]

    const summary = await recomputeStaleGroupingPatterns(db)

    expect(summary.recomputed).toBe(1) // rowA's own no-op rename
    expect(summary.merged).toBe(3) // B, then C, then D — all into rowA

    const rows = await allRows()
    expect(rows).toHaveLength(1)
    expect(rows[0].id).toBe(rowA.id)
    // If rowA's reprocessing had reset the running total to its own stale pre-sweep
    // usageCount (1), rowD's merge would land on 1 + 1000 = 1001, silently dropping
    // rowB's and rowC's contributions instead of the correct sum of all four.
    expect(rows[0].usageCount).toBe(10 + 100 + 1 + 1000)
  })

  it('resolves an approved-vs-rejected collision for the approved one and logs a warning', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})

    await insertPattern({
      name: 'legacy-approved',
      groupingPattern: '<CUR><AMT>00.00 legacy approved',
      status: PATTERN_STATUS.Approved,
      updatedAt: new Date('2026-01-01T00:00:00Z'), // older than the rejected row below: it wins all the same
    })
    await insertPattern({
      name: 'legacy-rejected',
      groupingPattern: '<CUR> <AMT> legacy rejected',
      status: PATTERN_STATUS.Rejected,
      updatedAt: new Date('2026-02-01T00:00:00Z'),
    })
    sampleStore['legacy-approved'] = [makeSample({ body: CURRENT_BODIES[0] })]
    sampleStore['legacy-rejected'] = [makeSample({ body: CURRENT_BODIES[1] })]

    await recomputeStaleGroupingPatterns(db)

    const rows = await allRows()
    expect(rows).toHaveLength(1)
    expect(rows[0].status).toBe(PATTERN_STATUS.Approved) // in use beats ignored, whatever the dates
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('merged pattern'))

    warnSpy.mockRestore()
  })

  it.each([
    ['Rose', 'rose'],
    ['the user', 'user'],
  ] as const)('keeps who decided about the format that wins, when %s approved it (#282)', async (_, decidedBy) => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    await insertPattern({
      name: 'legacy-draft',
      groupingPattern: '<CUR> <AMT> legacy draft',
      status: PATTERN_STATUS.NeedsReview,
      updatedAt: new Date('2026-02-01T00:00:00Z'),
    })
    await insertPattern({
      name: 'legacy-approved',
      groupingPattern: '<CUR><AMT>00.00 legacy approved',
      status: PATTERN_STATUS.Approved,
      decidedBy,
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    })
    sampleStore['legacy-draft'] = [makeSample({ body: CURRENT_BODIES[0] })]
    sampleStore['legacy-approved'] = [makeSample({ body: CURRENT_BODIES[1] })]

    await recomputeStaleGroupingPatterns(db)

    const rows = await allRows()
    expect(rows.map(({ status, decidedBy: decider }) => [status, decider])).toEqual([
      [PATTERN_STATUS.Approved, decidedBy],
    ])
  })

  it('deletes a stale needs-review row without samples, and its patternSmsGroup links', async () => {
    const row = await insertPattern({ name: 'orphan-needs-review', status: PATTERN_STATUS.NeedsReview })
    const sms = await insertSms()
    await insertLink(row.id, sms.id)
    // no MMKV samples seeded — getPatternSamplesByName returns []

    const summary = await recomputeStaleGroupingPatterns(db)

    expect(summary).toEqual({ recomputed: 0, merged: 0, deleted: 1, stampedOnly: 0 })
    const remaining = await db.select().from(patterns).where(eq(patterns.id, row.id))
    expect(remaining).toHaveLength(0)
    expect(await linksFor(row.id)).toHaveLength(0)
  })

  it('stamps an approved row without samples, leaving it untouched, and logs a warning', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const row = await insertPattern({
      name: 'orphan-approved',
      groupingPattern: '<CUR><AMT>00.00 orphan approved',
      status: PATTERN_STATUS.Approved,
    })

    const summary = await recomputeStaleGroupingPatterns(db)

    expect(summary).toEqual({ recomputed: 0, merged: 0, deleted: 0, stampedOnly: 1 })
    const [updated] = await db.select().from(patterns).where(eq(patterns.id, row.id))
    expect(updated.name).toBe('orphan-approved')
    expect(updated.groupingPattern).toBe('<CUR><AMT>00.00 orphan approved')
    expect(updated.normalizerVersion).toBe(NORMALIZER_VERSION)
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining(`pattern ${row.id}`))

    warnSpy.mockRestore()
  })

  describe('samples present but unusable (every body normalizes to empty)', () => {
    it('deletes a needs-review row instead of crashing the sweep', async () => {
      const row = await insertPattern({ name: 'blank-needs-review', status: PATTERN_STATUS.NeedsReview })
      sampleStore['blank-needs-review'] = [makeSample({ body: '   ' }), makeSample({ body: '' })]

      const summary = await recomputeStaleGroupingPatterns(db)

      expect(summary).toEqual({ recomputed: 0, merged: 0, deleted: 1, stampedOnly: 0 })
      expect(await db.select().from(patterns).where(eq(patterns.id, row.id))).toHaveLength(0)
    })

    it('stamps an approved row without recomputing instead of crashing the sweep', async () => {
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const row = await insertPattern({
        name: 'blank-approved',
        groupingPattern: '<CUR><AMT>00.00 blank approved',
        status: PATTERN_STATUS.Approved,
      })
      sampleStore['blank-approved'] = [makeSample({ body: '' })]

      const summary = await recomputeStaleGroupingPatterns(db)

      expect(summary).toEqual({ recomputed: 0, merged: 0, deleted: 0, stampedOnly: 1 })
      const [updated] = await db.select().from(patterns).where(eq(patterns.id, row.id))
      expect(updated.groupingPattern).toBe('<CUR><AMT>00.00 blank approved')
      expect(updated.normalizerVersion).toBe(NORMALIZER_VERSION)
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('no usable samples'))

      warnSpy.mockRestore()
    })
  })

  describe('first-run sweep (the stamping-gap: rows already current-format but stamped at the default 1)', () => {
    it('no-op restamps a row whose groupingPattern is already current-format, when samples exist', async () => {
      const row = await insertPattern({
        name: CURRENT_NAME,
        groupingPattern: CURRENT_TEMPLATE,
        status: PATTERN_STATUS.Approved,
      })
      sampleStore[CURRENT_NAME] = CURRENT_BODIES.map((body) => makeSample({ body }))

      const summary = await recomputeStaleGroupingPatterns(db)

      expect(summary).toEqual({ recomputed: 1, merged: 0, deleted: 0, stampedOnly: 0 })
      const [updated] = await db.select().from(patterns).where(eq(patterns.id, row.id))
      expect(updated.name).toBe(CURRENT_NAME)
      expect(updated.groupingPattern).toBe(CURRENT_TEMPLATE)
      expect(updated.normalizerVersion).toBe(NORMALIZER_VERSION)
    })

    it('deletes an already current-format needs-review row when samples are missing', async () => {
      const row = await insertPattern({
        name: CURRENT_NAME,
        groupingPattern: CURRENT_TEMPLATE,
        status: PATTERN_STATUS.NeedsReview,
      })
      // no samples seeded

      const summary = await recomputeStaleGroupingPatterns(db)

      expect(summary).toEqual({ recomputed: 0, merged: 0, deleted: 1, stampedOnly: 0 })
      expect(await db.select().from(patterns).where(eq(patterns.id, row.id))).toHaveLength(0)
    })
  })

  it('has the link repair run again when it changes formats, and not when none is stale (#276)', async () => {
    storage.set(MMKV_KEYS.PATTERNS.LINK_RULES, 1)
    await insertPattern({ name: 'already-current', normalizerVersion: NORMALIZER_VERSION })
    await recomputeStaleGroupingPatterns(db)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBe(1)

    await insertPattern({ name: 'legacy-links', status: PATTERN_STATUS.Approved })
    sampleStore['legacy-links'] = CURRENT_BODIES.map((body) => makeSample({ body }))
    await recomputeStaleGroupingPatterns(db)
    expect(storage.getNumber(MMKV_KEYS.PATTERNS.LINK_RULES)).toBeUndefined()
  })

  it('is a no-op when all rows are already current', async () => {
    await insertPattern({ name: 'already-current', normalizerVersion: NORMALIZER_VERSION })

    const summary = await recomputeStaleGroupingPatterns(db)

    expect(summary).toEqual({ recomputed: 0, merged: 0, deleted: 0, stampedOnly: 0 })
  })

  it('is safe to run twice — the second run touches nothing', async () => {
    await insertPattern({ name: 'legacy-idempotent', status: PATTERN_STATUS.Approved })
    sampleStore['legacy-idempotent'] = CURRENT_BODIES.map((body) => makeSample({ body }))

    const first = await recomputeStaleGroupingPatterns(db)
    expect(first.recomputed).toBe(1)

    const second = await recomputeStaleGroupingPatterns(db)
    expect(second).toEqual({ recomputed: 0, merged: 0, deleted: 0, stampedOnly: 0 })
  })

  describe('continuity across a normalizer bump (doc acceptance criterion)', () => {
    // The constant itself can't be bumped inside a test, but a bump's observable state
    // can: rows stamped below NORMALIZER_VERSION whose groupingPattern is an older
    // format, with MMKV samples carrying the original bodies. Bodies below are real
    // format families from sms-extraction-corpus.spec.ts (digits/names cooked per its
    // convention); each family seeds two sample bodies, and `fresh` is a held-out
    // message of the same format "arriving" after the recompute.
    interface ContinuityFamily {
      staleName: string
      staleTemplate: string
      status: (typeof PATTERN_STATUS)[keyof typeof PATTERN_STATUS]
      samples: string[]
      fresh: string
    }

    // corpus: 'hdfc upi debit to biller vpa, cta tail "to report"'
    const HDFC_VPA: ContinuityFamily = {
      staleName: 'stale-hdfc-vpa',
      staleTemplate:
        '<CUR><AMT>00.00 debited from a/c **<NUM> on <NUM>-<NUM>-<NUM> to VPA <MERCH>(UPI Ref No <NUM>). Not you? Call on <NUM> to report',
      status: PATTERN_STATUS.Approved,
      samples: [
        'Rs 589.00 debited from a/c **5432 on 29-05-19 to VPA billdesk.airtel-postpaid@icici(UPI Ref No 543210987654). Not you? Call on 54321098765 to report',
        'Rs 1,249.00 debited from a/c **5432 on 14-08-19 to VPA billdesk.tneb@icici(UPI Ref No 543210912345). Not you? Call on 54321098765 to report',
      ],
      fresh:
        'Rs 60.00 debited from a/c **5432 on 02-01-20 to VPA storeskm@okicici(UPI Ref No 543219876543). Not you? Call on 54321098765 to report',
    }

    // corpus: 'sbi upi transfer, amount without currency marker'
    const SBI_TRF: ContinuityFamily = {
      staleName: 'stale-sbi-trf',
      staleTemplate:
        'Dear UPI user A/C X<NUM> debited by <AMT>0.0 on date <NUM><MERCH> Refno <NUM>. If not u? call <NUM>. -SBI',
      status: PATTERN_STATUS.Approved,
      samples: [
        'Dear UPI user A/C X5432 debited by 50.0 on date 05May24 trf to Mr Arun Prakash Refno 543210987654. If not u? call 5432109876. -SBI',
        'Dear UPI user A/C X5432 debited by 250.0 on date 18Jun24 trf to Mrs Kavitha R Refno 543210955555. If not u? call 5432109876. -SBI',
      ],
      fresh:
        'Dear UPI user A/C X5432 debited by 1500.0 on date 02Jul24 trf to PARKING PLAZA Refno 543210911111. If not u? call 5432109876. -SBI',
    }

    // corpus: 'icici credit card spend with Avl Lmt tail' — rejected, so this family
    // also covers suppression continuity (the PR #46 bug class: rejected patterns
    // resurfacing after a normalizer change).
    const ICICI_CARD: ContinuityFamily = {
      staleName: 'stale-icici-card',
      staleTemplate:
        '<CUR> <AMT>0.00 spent on ICICI Bank Card XX<NUM> at IND*<MERCH> -. Avl Lmt: <CUR> <NUM>. To dispute,call <NUM>/SMS BLOCK <NUM> to <NUM>',
      status: PATTERN_STATUS.Rejected,
      samples: [
        'INR 920.00 spent on ICICI Bank Card XX5432 on 13-Oct-23 at IND*Amazon.in -. Avl Lmt: INR 2,63,617.00. To dispute,call 18002662/SMS BLOCK 4321 to 5432109876',
        'INR 1,499.00 spent on ICICI Bank Card XX5432 on 02-Nov-23 at IND*Flipkart.com -. Avl Lmt: INR 1,13,618.00. To dispute,call 18002662/SMS BLOCK 4321 to 5432109876',
      ],
      fresh:
        'INR 75.50 spent on ICICI Bank Card XX5432 on 25-Dec-23 at IND*Zomato.in -. Avl Lmt: INR 98,760.00. To dispute,call 18002662/SMS BLOCK 4321 to 5432109876',
    }

    const FAMILIES = [HDFC_VPA, SBI_TRF, ICICI_CARD]

    function toCandidates<T extends { groupingPattern: string }>(rows: T[]) {
      return rows.map((row) => ({
        value: row,
        groupingPattern: row.groupingPattern,
        bigrams: bigrams(row.groupingPattern),
      }))
    }

    async function seedFamilies() {
      const idByStaleName = new Map<string, number>()
      for (const family of FAMILIES) {
        const row = await insertPattern({
          name: family.staleName,
          groupingPattern: family.staleTemplate,
          status: family.status,
        })
        sampleStore[family.staleName] = family.samples.map((body, i) => makeSample({ body, smsId: 800 + i }))
        idByStaleName.set(family.staleName, row.id)
      }
      return idByStaleName
    }

    it('recomputed patterns keep matching fresh messages of their format, and rejected ones keep suppressing', async () => {
      const idByStaleName = await seedFamilies()

      const summary = await recomputeStaleGroupingPatterns(db)
      expect(summary).toEqual({ recomputed: 3, merged: 0, deleted: 0, stampedOnly: 0 })

      const rows = await allRows()
      expect(rows).toHaveLength(3)
      for (const row of rows) {
        expect(row.normalizerVersion).toBe(NORMALIZER_VERSION)
      }

      // Match the way sms-sync-service does: normalized fresh body against
      // active/rejected candidates (exact fast path, Dice >= 0.8 fallback).
      const active = toCandidates(rows.filter((r) => r.status !== PATTERN_STATUS.Rejected))
      const rejected = toCandidates(rows.filter((r) => r.status === PATTERN_STATUS.Rejected))

      const hdfcMatch = matchPattern(normalizeSMSTemplate(HDFC_VPA.fresh), active)
      expect(hdfcMatch?.value.id).toBe(idByStaleName.get(HDFC_VPA.staleName))

      const sbiMatch = matchPattern(normalizeSMSTemplate(SBI_TRF.fresh), active)
      expect(sbiMatch?.value.id).toBe(idByStaleName.get(SBI_TRF.staleName))

      const suppressed = matchPattern(normalizeSMSTemplate(ICICI_CARD.fresh), rejected)
      expect(suppressed?.value.id).toBe(idByStaleName.get(ICICI_CARD.staleName))
    })

    it('a later discovery of the same format keeps the recomputed row as it is instead of duplicating it', async () => {
      await seedFamilies()
      await recomputeStaleGroupingPatterns(db)

      const [hdfcRow] = (await allRows()).filter((r) => r.groupingPattern === normalizeSMSTemplate(HDFC_VPA.samples[0]))
      expect(hdfcRow).toBeDefined()

      // Hash stability is what makes the insert find the same row: a fresh message
      // of the format must normalize to exactly the recomputed groupingPattern.
      const freshTemplate = normalizeSMSTemplate(HDFC_VPA.fresh)
      expect(freshTemplate).toBe(hdfcRow.groupingPattern)

      const draft: DistinctPattern = {
        id: '1',
        template: 'Rs <AMT> debited from a/c **5432 to VPA <MERCHANT>',
        groupingTemplate: freshTemplate,
        occurrences: 1,
        transactions: [],
        patternType: TRANSACTION_TYPE.Debit,
        status: PATTERN_STATUS.NeedsReview,
      }
      expect(await insertNewPatterns([draft])).toEqual([])

      const rows = await allRows()
      expect(rows).toHaveLength(3) // no fourth row
      expect(rows.find((r) => r.id === hdfcRow.id)).toEqual(hdfcRow)
    })
  })

  describe('two formats that become one after the v3 rule change (#273)', () => {
    // Made-up messages in a bank's wording. Before v3 "RAVI SINGH" and "HILLSIDE DINER" held the letters of SI, so
    // their payments had a format of their own; now they have the text of the ordinary one.
    const paidTo = (name: string, amount: string, day: number, ref: string) =>
      `Rs.${amount} debited from A/c XX0000 to ${name} on ${String(day).padStart(2, '0')}-04-26. Ref ${ref}`
    const ORDINARY_BODIES = [
      paidTo('ASHA MEHTA', '1,500.00', 1, '987654321001'),
      paidTo('CORNER DAIRY', '45.50', 2, '987654321002'),
    ]
    const RAVI_BODIES = [
      paidTo('RAVI SINGH', '300.00', 3, '987654321003'),
      paidTo('RAVI SINGH', '75.00', 4, '987654321004'),
    ]
    const V3_TEMPLATE = normalizeSMSTemplate(ORDINARY_BODIES[0])
    const V3_NAME = murmurHash32(V3_TEMPLATE)
    // What v2 made of a payment to Ravi Singh, written by hand so that the spec doesn't need the old code.
    const RAVI_V2_TEMPLATE = '<CUR><AMT> debited from A/c <LAST4> to RAVI SINGH on <DATE>. Ref <REF>'
    const RAVI_V2_NAME = murmurHash32(RAVI_V2_TEMPLATE)

    const ORDINARY_TEMPLATE = buildTemplateFromLabels([
      { body: ORDINARY_BODIES[0], amount: 1500, merchant: 'ASHA MEHTA' },
      { body: ORDINARY_BODIES[1], amount: 45.5, merchant: 'CORNER DAIRY' },
    ])!.template
    const RAVI_TEMPLATE = buildTemplateFromLabels([
      { body: RAVI_BODIES[0], amount: 300 },
      { body: RAVI_BODIES[1], amount: 75 },
    ])!.template

    const OCTOBER = new Date('2026-10-05T09:00:00Z')
    const DECEMBER = new Date('2026-12-20T09:00:00Z')

    interface Side {
      status: (typeof PATTERN_STATUS)[keyof typeof PATTERN_STATUS]
      updatedAt: Date
    }

    async function seedOrdinary(side: Side) {
      const row = await insertPattern({
        name: V3_NAME,
        groupingPattern: V3_TEMPLATE,
        extractionPattern: ORDINARY_TEMPLATE,
        normalizerVersion: 2,
        usageCount: 4,
        ...side,
      })
      sampleStore[V3_NAME] = ORDINARY_BODIES.map((body, i) => makeSample({ body, smsId: 100 + i }))
      return row
    }

    async function seedRavi(side: Side) {
      const row = await insertPattern({
        name: RAVI_V2_NAME,
        groupingPattern: RAVI_V2_TEMPLATE,
        extractionPattern: RAVI_TEMPLATE,
        normalizerVersion: 2,
        usageCount: 1,
        ...side,
      })
      sampleStore[RAVI_V2_NAME] = RAVI_BODIES.map((body, i) => makeSample({ body, smsId: 200 + i }))
      return row
    }

    it('gives both the same text after the change, and different ones before it', () => {
      expect(normalizeSMSTemplate(RAVI_BODIES[0])).toBe(V3_TEMPLATE)
      expect(RAVI_V2_NAME).not.toBe(V3_NAME)
    })

    const approved = PATTERN_STATUS.Approved
    const ignored = PATTERN_STATUS.Rejected
    const draft = PATTERN_STATUS.NeedsReview
    const CASES: { title: string; older: Side; newer: Side; winner: 'older' | 'newer' }[] = [
      {
        title: 'an approved format with a newer draft stays approved',
        older: { status: approved, updatedAt: OCTOBER },
        newer: { status: draft, updatedAt: DECEMBER },
        winner: 'older',
      },
      {
        title: 'an ignored format with a newer draft stays ignored',
        older: { status: ignored, updatedAt: OCTOBER },
        newer: { status: draft, updatedAt: DECEMBER },
        winner: 'older',
      },
      {
        title: 'an approved format with a later ignored one stays approved',
        older: { status: approved, updatedAt: OCTOBER },
        newer: { status: ignored, updatedAt: DECEMBER },
        winner: 'older',
      },
      {
        title: 'an ignored format with a later approved one becomes approved',
        older: { status: ignored, updatedAt: OCTOBER },
        newer: { status: approved, updatedAt: DECEMBER },
        winner: 'newer',
      },
      {
        title: 'between two drafts, the later one wins',
        older: { status: draft, updatedAt: OCTOBER },
        newer: { status: draft, updatedAt: DECEMBER },
        winner: 'newer',
      },
    ]

    describe.each([
      { order: 'the older row first', olderFirst: true },
      { order: 'the older row last', olderFirst: false },
    ])('with $order', ({ olderFirst }) => {
      describe.each([
        { holder: 'the ordinary format is the older one', ordinaryIsOlder: true },
        { holder: "Ravi Singh's format is the older one", ordinaryIsOlder: false },
      ])('when $holder', ({ ordinaryIsOlder }) => {
        it.each(CASES)('$title, with its template, examples and updatedAt', async ({ older, newer, winner }) => {
          const seedOlder = () => (ordinaryIsOlder ? seedOrdinary(older) : seedRavi(older))
          const seedNewer = () => (ordinaryIsOlder ? seedRavi(newer) : seedOrdinary(newer))
          const olderRow = olderFirst ? await seedOlder() : undefined
          const newerRow = await seedNewer()
          const olderRowLast = olderFirst ? olderRow! : await seedOlder()
          const sms = [await insertSms(), await insertSms(), await insertSms()]
          await insertLink(olderRowLast.id, sms[0].id)
          await insertLink(olderRowLast.id, sms[1].id)
          await insertLink(newerRow.id, sms[1].id)
          await insertLink(newerRow.id, sms[2].id)

          const summary = await recomputeStaleGroupingPatterns(db)

          expect(summary.merged).toBe(1)
          const rows = await allRows()
          expect(rows).toHaveLength(1)
          const [survivor] = rows
          const won = winner === 'older' ? olderRowLast : newerRow
          expect(survivor).toMatchObject({
            name: V3_NAME,
            groupingPattern: V3_TEMPLATE,
            normalizerVersion: NORMALIZER_VERSION,
            status: won.status,
            extractionPattern: won.extractionPattern,
            updatedAt: won.updatedAt,
            usageCount: 5,
          })
          const wonSamples = won.extractionPattern === ORDINARY_TEMPLATE ? [100, 101] : [200, 201]
          expect(sampleStore[V3_NAME].map((sample) => sample.smsId)).toEqual(wonSamples)
          expect(Object.keys(sampleStore)).toEqual([V3_NAME])
          const links = await linksFor(survivor.id)
          expect(links.map((link) => link.smsId).sort((a, b) => a - b)).toEqual(sms.map((row) => row.id))
        })
      })
    })

    it('keeps updatedAt of a format that is only renamed', async () => {
      const row = await insertPattern({
        name: RAVI_V2_NAME,
        groupingPattern: RAVI_V2_TEMPLATE,
        normalizerVersion: 2,
        status: approved,
        updatedAt: OCTOBER,
      })
      sampleStore[RAVI_V2_NAME] = RAVI_BODIES.map((body, i) => makeSample({ body, smsId: 200 + i }))

      await recomputeStaleGroupingPatterns(db)

      const [updated] = await db.select().from(patterns).where(eq(patterns.id, row.id))
      expect(updated.name).toBe(V3_NAME)
      expect(updated.updatedAt).toEqual(OCTOBER)
    })

    it('reads a new payment to Ravi Singh with the approved format, and an ignored one still holds its back', async () => {
      const approvedRow = await seedOrdinary({ status: approved, updatedAt: OCTOBER })
      await seedRavi({ status: draft, updatedAt: DECEMBER })
      // A card's wording, ignored by the user; its draft for Hillside Diner was found later.
      const spentAt = (name: string, amount: string) => `INR ${amount} spent on Card XX0000 at ${name} on 05-04-26`
      const cardTemplate = normalizeSMSTemplate(spentAt('DEMO STORES', '10.00'))
      const ignoredRow = await insertPattern({
        name: murmurHash32(cardTemplate),
        groupingPattern: cardTemplate,
        normalizerVersion: 2,
        status: ignored,
        updatedAt: OCTOBER,
      })
      sampleStore[ignoredRow.name] = [makeSample({ body: spentAt('DEMO STORES', '10.00'), smsId: 300 })]
      const hillsideV2 = '<CUR><AMT> spent on Card <LAST4> at HILLSIDE DINER on <DATE>'
      await insertPattern({
        name: murmurHash32(hillsideV2),
        groupingPattern: hillsideV2,
        normalizerVersion: 2,
        status: draft,
        updatedAt: DECEMBER,
      })
      sampleStore[murmurHash32(hillsideV2)] = [makeSample({ body: spentAt('HILLSIDE DINER', '640.00'), smsId: 301 })]

      await recomputeStaleGroupingPatterns(db)

      const rows = await allRows()
      expect(rows.map((row) => row.id).sort((a, b) => a - b)).toEqual([approvedRow.id, ignoredRow.id])
      const toMessage = (body: string, id: string) => ({
        id,
        body,
        address: 'AD-HDFCBK-S',
        date: 0,
        read: true,
        type: 1,
      })
      const result = triageSms(
        [
          toMessage(paidTo('RAVI SINGH', '220.00', 9, '987654321009'), 'ravi'),
          toMessage(spentAt('HILLSIDE DINER', '510.00'), 'hillside'),
        ],
        {
          activeCandidates: toMatchCandidates(rows.filter((row) => row.status === approved)),
          rejectedCandidates: toMatchCandidates(rows.filter((row) => row.status === ignored)),
        }
      )
      expect(result.extracted).toEqual([
        expect.objectContaining({ patternId: approvedRow.id, amount: 220, merchantRaw: 'RAVI SINGH' }),
      ])
      expect(result.heldBack.map((sms) => sms.id)).toEqual(['hillside'])
    })

    describe('messages an ignored format held back', () => {
      async function heldBack() {
        return db.select().from(smsMessages).where(eq(smsMessages.matchStatus, SMS_MATCH_STATUS.FormatIgnored))
      }

      it.each([
        { title: 'return when the merged format is in use', ravi: ignored, ordinary: approved, held: 0 },
        { title: 'stay held back when an ignored format wins over a draft', ravi: ignored, ordinary: draft, held: 2 },
        { title: 'stay held back when both were ignored', ravi: ignored, ordinary: ignored, held: 2 },
        { title: 'stay held back when neither was ignored', ravi: draft, ordinary: approved, held: 2 },
      ])('$title', async ({ ravi, ordinary, held }) => {
        await seedOrdinary({ status: ordinary, updatedAt: OCTOBER })
        await seedRavi({ status: ravi, updatedAt: DECEMBER })
        // Messages are stored encrypted: releaseHeldBack() reads them to see which ignored format still holds them.
        for (const body of RAVI_BODIES)
          await insertSms({ body: encryptText(body), matchStatus: SMS_MATCH_STATUS.FormatIgnored })
        const other = await insertSms({ matchStatus: SMS_MATCH_STATUS.Skipped })

        await recomputeStaleGroupingPatterns(db)

        expect(await heldBack()).toHaveLength(held)
        const [skipped] = await db.select().from(smsMessages).where(eq(smsMessages.id, other.id))
        expect(skipped.matchStatus).toBe(SMS_MATCH_STATUS.Skipped)
      })

      it('of Ravi Singh come back to be read by the approved format', async () => {
        await seedOrdinary({ status: approved, updatedAt: OCTOBER })
        await seedRavi({ status: ignored, updatedAt: DECEMBER })
        const held = await insertSms({ body: encryptText(RAVI_BODIES[0]), matchStatus: SMS_MATCH_STATUS.FormatIgnored })

        await recomputeStaleGroupingPatterns(db)

        const [back] = await db.select().from(smsMessages).where(eq(smsMessages.id, held.id))
        expect(back.matchStatus).toBe(SMS_MATCH_STATUS.Unmatched)
      })
    })

    it('gives the merged format the direction of its template when format-direction runs after it', async () => {
      // A money-in draft, stored as money out before #270, goes into a money-in format the user approved.
      const creditBody = (name: string, amount: string) =>
        `Rs.${amount} credited to A/c XX0000 from ${name} on 05-04-26. Ref 987654321010`
      const ordinary = creditBody('ASHA MEHTA', '900.00')
      const creditTemplate = buildTemplateFromLabels([
        { body: ordinary, amount: 900, merchant: 'ASHA MEHTA' },
      ])!.template
      const text = normalizeSMSTemplate(ordinary)
      expect(formatDirection(creditTemplate)).toBe(TRANSACTION_TYPE.Credit)
      await insertPattern({
        name: murmurHash32(text),
        groupingPattern: text,
        extractionPattern: creditTemplate,
        normalizerVersion: 2,
        status: approved,
        type: TRANSACTION_TYPE.Debit,
        updatedAt: OCTOBER,
      })
      sampleStore[murmurHash32(text)] = [makeSample({ body: ordinary, smsId: 600 })]
      const raviV2 = '<CUR><AMT> credited to A/c <LAST4> from RAVI SINGH on <DATE>. Ref <REF>'
      await insertPattern({
        name: murmurHash32(raviV2),
        groupingPattern: raviV2,
        extractionPattern: RAVI_TEMPLATE,
        normalizerVersion: 2,
        status: draft,
        type: TRANSACTION_TYPE.Debit,
        updatedAt: DECEMBER,
      })
      sampleStore[murmurHash32(raviV2)] = [makeSample({ body: creditBody('RAVI SINGH', '150.00'), smsId: 601 })]

      await recomputeStaleGroupingPatterns(db)
      await turnFormatDirections(db)

      const rows = await allRows()
      expect(rows).toHaveLength(1)
      expect(rows[0].extractionPattern).toBe(creditTemplate)
      expect(rows[0].type).toBe(formatDirection(rows[0].extractionPattern))
    })

    describe('cut short and run again', () => {
      // Every kind of step: a rename, merges both ways, a deletion and a format stamped without examples.
      async function seedMany() {
        await seedRavi({ status: draft, updatedAt: DECEMBER })
        await seedOrdinary({ status: approved, updatedAt: OCTOBER })
        const hillsideV2 = '<CUR><AMT> debited from A/c <LAST4> to HILLSIDE DINER on <DATE>. Ref <REF>'
        await insertPattern({
          name: murmurHash32(hillsideV2),
          groupingPattern: hillsideV2,
          normalizerVersion: 2,
          status: ignored,
          updatedAt: DECEMBER,
          usageCount: 2,
        })
        sampleStore[murmurHash32(hillsideV2)] = [
          makeSample({ body: paidTo('HILLSIDE DINER', '640.00', 6, '987654321006'), smsId: 400 }),
        ]
        await insertPattern({ name: 'renamed', groupingPattern: 'old text', normalizerVersion: 2, updatedAt: OCTOBER })
        sampleStore.renamed = CURRENT_BODIES.map((body, i) => makeSample({ body, smsId: 500 + i }))
        await insertPattern({ name: 'draft-without-examples', normalizerVersion: 2 })
        await insertPattern({ name: 'approved-without-examples', normalizerVersion: 2, status: approved })
        for (const row of await allRows()) {
          const sms = await insertSms()
          await insertLink(row.id, sms.id)
        }
      }

      async function state() {
        const rows = (await allRows()).sort((a, b) => a.id - b.id)
        const links = (await db.select().from(patternSmsGroup)).map(({ patternId, smsId }) => ({ patternId, smsId }))
        return { rows, links, samples: structuredClone(sampleStore) }
      }

      let expected: Awaited<ReturnType<typeof state>>
      let staleIds: number[]

      beforeEach(async () => {
        jest.spyOn(console, 'warn').mockImplementation(() => {})
        await seedMany()
        staleIds = (await allRows()).map((row) => row.id)
        await recomputeStaleGroupingPatterns(db)
        expected = await state()
        // Start again from the same data.
        await db.delete(patternSmsGroup)
        await db.delete(patterns)
        await db.delete(smsMessages)
        await client.execute(
          "DELETE FROM sqlite_sequence WHERE name IN ('patterns', 'pattern_sms_group', 'sms_messages')"
        )
        sampleStore = {}
        await seedMany()
      })

      afterEach(() => jest.restoreAllMocks())

      it('ends as an uncut sweep did', () => {
        // Ravi Singh's and Hillside Diner's formats went into the ordinary one, which stays approved; the draft without
        // examples went.
        expect(expected.rows.map((row) => [row.status, row.normalizerVersion])).toEqual([
          [approved, 3],
          [draft, 3],
          [approved, 3],
        ])
      })

      it.each([0, 1, 2, 3, 4, 5])('when the database refuses to change the format at %i', async (index) => {
        const id = staleIds[index]
        await client.execute(
          `CREATE TRIGGER refuse_update BEFORE UPDATE ON patterns WHEN OLD.id = ${id} BEGIN SELECT RAISE(ABORT, 'disk full'); END`
        )
        await client.execute(
          `CREATE TRIGGER refuse_delete BEFORE DELETE ON patterns WHEN OLD.id = ${id} BEGIN SELECT RAISE(ABORT, 'disk full'); END`
        )
        await expect(recomputeStaleGroupingPatterns(db)).rejects.toThrow()
        await client.execute('DROP TRIGGER refuse_update')
        await client.execute('DROP TRIGGER refuse_delete')

        await recomputeStaleGroupingPatterns(db)

        expect(await state()).toEqual(expected)
      })

      it.each([0, 1, 2])('when saving the examples fails at the write %i', async (index) => {
        const save = mockSetSamples.getMockImplementation()!
        let calls = 0
        mockSetSamples.mockImplementation((...args: [string, ReviewTxn[]]) => {
          if (calls++ === index) throw new Error('MMKV full')
          save(...args)
        })
        await expect(recomputeStaleGroupingPatterns(db)).rejects.toThrow('MMKV full')
        mockSetSamples.mockImplementation(save)

        await recomputeStaleGroupingPatterns(db)

        expect(await state()).toEqual(expected)
      })

      it.each([0, 1, 2])('when deleting old examples fails at the delete %i', async (index) => {
        const remove = mockDeleteSamples.getMockImplementation()!
        let calls = 0
        mockDeleteSamples.mockImplementation((name: string) => {
          if (calls++ === index) throw new Error('MMKV full')
          remove(name)
        })
        await expect(recomputeStaleGroupingPatterns(db)).rejects.toThrow('MMKV full')
        mockDeleteSamples.mockImplementation(remove)

        await recomputeStaleGroupingPatterns(db)

        const { rows, links } = await state()
        expect({ rows, links }).toEqual({ rows: expected.rows, links: expected.links })
        // The key that was not deleted stays behind, unread: no format has its name.
        for (const name of Object.keys(expected.samples)) expect(sampleStore[name]).toEqual(expected.samples[name])
      })
    })
  })

  describe('winningFormat', () => {
    const at = (iso: string) => new Date(iso)
    type Format = Pick<Pattern, 'status' | 'updatedAt'>
    type Decided = Pick<Pattern, 'status' | 'updatedAt' | 'decidedBy'>
    it('takes a decision over a draft, whichever is newer', () => {
      const decided: Format = { status: PATTERN_STATUS.Approved, updatedAt: at('2026-10-01') }
      const newerDraft: Format = { status: PATTERN_STATUS.NeedsReview, updatedAt: at('2026-12-01') }
      expect(winningFormat(decided, newerDraft)).toBe(decided)
      expect(winningFormat(newerDraft, decided)).toBe(decided)
    })

    it('takes approved over ignored, and ignored over a draft, whichever is newer', () => {
      const approved: Format = { status: PATTERN_STATUS.Approved, updatedAt: at('2026-10-01') }
      const ignored: Format = { status: PATTERN_STATUS.Rejected, updatedAt: at('2026-11-01') }
      const draft: Format = { status: PATTERN_STATUS.NeedsReview, updatedAt: at('2026-12-01') }
      expect(winningFormat(approved, ignored)).toBe(approved)
      expect(winningFormat(ignored, approved)).toBe(approved)
      expect(winningFormat(draft, ignored)).toBe(ignored)
    })

    it('takes the user’s decision over Rose’s between two of a kind, whichever is newer (#282)', () => {
      const taught: Decided = { status: PATTERN_STATUS.Approved, decidedBy: 'user', updatedAt: at('2026-10-01') }
      const rosesNewer: Decided = { status: PATTERN_STATUS.Approved, decidedBy: 'rose', updatedAt: at('2026-12-01') }
      expect(winningFormat(taught, rosesNewer)).toBe(taught)
      expect(winningFormat(rosesNewer, taught)).toBe(taught)
    })

    it('takes the later of two of a kind, and the holder on a tie', () => {
      const older: Format = { status: PATTERN_STATUS.Rejected, updatedAt: at('2026-10-01') }
      const newer: Format = { status: PATTERN_STATUS.Rejected, updatedAt: at('2026-12-01') }
      const sameDay: Format = { status: PATTERN_STATUS.Rejected, updatedAt: at('2026-10-01') }
      expect(winningFormat(older, newer)).toBe(newer)
      expect(winningFormat(older, sameDay)).toBe(older)
    })
  })
})
