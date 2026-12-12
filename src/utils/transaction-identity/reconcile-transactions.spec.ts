import { type ExistingTransaction, type ReconcileTransaction, reconcileTransactions } from './reconcile-transactions'

const REF_A = '412345678901'
const REF_B = '412345678902'

function txn(overrides: Partial<ReconcileTransaction> = {}): ReconcileTransaction {
  return { amount: 250, type: 'debit', date: '2024-04-10', ...overrides }
}

function row(id: number, overrides: Partial<ExistingTransaction> = {}): ExistingTransaction {
  return { id, parentId: null, deletedAt: null, ...txn(), ...overrides }
}

describe('reconcileTransactions', () => {
  it('inserts everything when nothing exists', () => {
    expect(reconcileTransactions([txn(), txn({ amount: 99 })], [])).toEqual([
      { kind: 'insert', warnings: [] },
      { kind: 'insert', warnings: [] },
    ])
  })

  describe('rule 1: same reference', () => {
    it('is a ref duplicate when amount and type match, whatever the date', () => {
      const [decision] = reconcileTransactions(
        [txn({ refNumber: REF_A, date: '2024-04-20' })],
        [row(7, { refNumber: REF_A })]
      )
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7, confidence: 'ref' })
    })

    it('compares normalized references', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: `0000${REF_A}` })], [row(7, { refNumber: REF_A })])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7, confidence: 'ref' })
    })

    it('matches a reference that normalizes to 11 digits', () => {
      const [decision] = reconcileTransactions(
        [txn({ refNumber: '0000012345678901' })],
        [row(7, { refNumber: '12345678901' })]
      )
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7, confidence: 'ref' })
    })

    it('prefers a reference match over a closer fallback match', () => {
      const [decision] = reconcileTransactions(
        [txn({ refNumber: REF_A })],
        [row(1), row(2, { refNumber: REF_A, date: '2024-04-12' })]
      )
      expect(decision).toMatchObject({ existingId: 2, confidence: 'ref' })
    })
  })

  describe('rule 2: same reference, different amount or type', () => {
    it('warns of a refund when only the type differs', () => {
      const [decision] = reconcileTransactions(
        [txn({ type: 'credit', refNumber: REF_A })],
        [row(7, { type: 'debit', refNumber: REF_A })]
      )
      expect(decision).toEqual({ kind: 'insert', warnings: [{ kind: 'refund', existingId: 7 }] })
    })

    it('warns of a refund when the accounts match', () => {
      const [decision] = reconcileTransactions(
        [txn({ type: 'credit', account: '1234', refNumber: REF_A })],
        [row(7, { type: 'debit', account: 'XX1234', refNumber: REF_A })]
      )
      expect(decision.warnings).toEqual([{ kind: 'refund', existingId: 7 }])
    })

    it('warns of a transfer when both accounts are known and differ', () => {
      const [decision] = reconcileTransactions(
        [txn({ type: 'credit', account: '1234', refNumber: REF_A })],
        [row(7, { type: 'debit', account: '5678', refNumber: REF_A })]
      )
      expect(decision).toEqual({ kind: 'insert', warnings: [{ kind: 'transfer', existingId: 7 }] })
    })

    it('warns of a reference mismatch when the amount differs', () => {
      const [decision] = reconcileTransactions(
        [txn({ amount: 300, refNumber: REF_A })],
        [row(7, { amount: 250, refNumber: REF_A })]
      )
      expect(decision).toEqual({ kind: 'insert', warnings: [{ kind: 'reference-mismatch', existingId: 7 }] })
    })

    it('keeps the warning when the row is a duplicate of another row', () => {
      const [decision] = reconcileTransactions(
        [txn({ type: 'credit', refNumber: REF_A })],
        [row(7, { type: 'debit', refNumber: REF_A }), row(8, { type: 'credit', refNumber: REF_A })]
      )
      expect(decision).toMatchObject({
        kind: 'duplicate',
        existingId: 8,
        warnings: [{ kind: 'refund', existingId: 7 }],
      })
    })
  })

  describe('rule 3: different references', () => {
    it('is never a duplicate, even with the same amount, type and date', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: REF_A })], [row(7, { refNumber: REF_B })])
      expect(decision).toEqual({ kind: 'insert', warnings: [] })
    })

    it('ignores weak references: a 4-digit reference falls back against a 12-digit one', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: '0000000000001234' })], [row(7, { refNumber: REF_A })])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7, confidence: 'weak' })
    })
  })

  describe('rule 4: fallback without a shared reference', () => {
    it('matches on amount, type and date when one side has no reference', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: REF_A })], [row(7)])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7 })
    })

    it('treats a 4-digit reference as no reference', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: '1234' })], [row(7)])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7 })
    })

    it('matches within the window and not beyond it', () => {
      const [nextDay, twoDaysLater] = reconcileTransactions(
        [txn({ date: '2024-04-11' }), txn({ date: '2024-04-12' })],
        [row(7), row(8, { date: '2024-04-14' })]
      )
      expect(nextDay).toMatchObject({ kind: 'duplicate', existingId: 7 })
      expect(twoDaysLater).toMatchObject({ kind: 'insert' })
    })

    it('counts the window in calendar days across a month end', () => {
      const [decision] = reconcileTransactions([txn({ date: '2024-03-01' })], [row(7, { date: '2024-02-29' })])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7 })
    })

    it('takes a configurable window', () => {
      const incoming = [txn({ date: '2024-04-13' })]
      expect(reconcileTransactions(incoming, [row(7)])[0].kind).toBe('insert')
      expect(reconcileTransactions(incoming, [row(7)], { windowDays: 3 })[0]).toMatchObject({ existingId: 7 })
      expect(reconcileTransactions([txn({ date: '2024-04-11' })], [row(7)], { windowDays: 0 })[0].kind).toBe('insert')
    })

    it('needs the same amount and type', () => {
      const decisions = reconcileTransactions([txn({ amount: 250.01 }), txn({ type: 'credit' })], [row(7)])
      expect(decisions.map((decision) => decision.kind)).toEqual(['insert', 'insert'])
    })

    it('compares amounts to the paisa', () => {
      const [decision] = reconcileTransactions([txn({ amount: 0.1 + 0.2 })], [row(7, { amount: 0.3 })])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7 })
    })

    it('rejects a candidate when both accounts are known and differ', () => {
      const [decision] = reconcileTransactions([txn({ account: '1234' })], [row(7, { account: '5678' })])
      expect(decision.kind).toBe('insert')
    })

    it('accepts accounts that match as a suffix', () => {
      const [decision] = reconcileTransactions([txn({ account: '234' })], [row(7, { account: '1234' })])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7 })
    })

    it('does not match a row with an unreadable date', () => {
      const [decision] = reconcileTransactions([txn({ date: '10/04/2024' })], [row(7)])
      expect(decision.kind).toBe('insert')
    })
  })

  describe('rule 5: one to one, closest date first', () => {
    it('lets one existing row absorb only one incoming row', () => {
      const decisions = reconcileTransactions([txn(), txn()], [row(7)])
      expect(decisions.map((decision) => decision.kind)).toEqual(['duplicate', 'insert'])
    })

    it('keeps two identical purchases on one day as two transactions', () => {
      const decisions = reconcileTransactions([txn(), txn()], [row(7), row(8)])
      expect(decisions.map((decision) => decision.kind === 'duplicate' && decision.existingId)).toEqual([7, 8])
    })

    it('pairs same-amount rows on adjacent days with the right existing rows', () => {
      const decisions = reconcileTransactions(
        [txn({ date: '2024-04-11' }), txn({ date: '2024-04-10' })],
        [row(7, { date: '2024-04-10' }), row(8, { date: '2024-04-11' })]
      )
      expect(decisions.map((decision) => decision.kind === 'duplicate' && decision.existingId)).toEqual([8, 7])
    })

    it('gives the closer existing row to the incoming row that is closest to it', () => {
      const decisions = reconcileTransactions(
        [txn({ date: '2024-04-09' }), txn({ date: '2024-04-10' })],
        [row(7, { date: '2024-04-10' })]
      )
      expect(decisions.map((decision) => decision.kind)).toEqual(['insert', 'duplicate'])
    })
  })

  describe('rule 6: fallback confidence', () => {
    it('is strong with equal accounts on the same day', () => {
      const [decision] = reconcileTransactions([txn({ account: '1234' })], [row(7, { account: 'XX1234' })])
      expect(decision).toMatchObject({ confidence: 'strong' })
    })

    it('is weak with equal accounts on different days', () => {
      const [decision] = reconcileTransactions(
        [txn({ account: '1234', date: '2024-04-11' })],
        [row(7, { account: '1234' })]
      )
      expect(decision).toMatchObject({ confidence: 'weak' })
    })

    it('is weak when an account is missing', () => {
      const [decision] = reconcileTransactions([txn({ account: '1234' })], [row(7)])
      expect(decision).toMatchObject({ confidence: 'weak' })
    })

    it('prefers a strong candidate over a weak one on the same day', () => {
      const [decision] = reconcileTransactions([txn({ account: '1234' })], [row(7), row(8, { account: '1234' })])
      expect(decision).toMatchObject({ existingId: 8, confidence: 'strong' })
    })
  })

  describe('rule 7: soft-deleted rows', () => {
    it('matches a deleted row so it is not inserted again', () => {
      const deletedAt = new Date('2024-05-01T00:00:00Z')
      const decisions = reconcileTransactions(
        [txn(), txn({ amount: 99, refNumber: REF_A })],
        [row(7, { deletedAt }), row(8, { amount: 99, refNumber: REF_A, deletedAt })]
      )
      expect(decisions).toMatchObject([
        { kind: 'duplicate', existingId: 7 },
        { kind: 'duplicate', existingId: 8, confidence: 'ref' },
      ])
    })
  })

  describe('rule 8: only top-level rows', () => {
    it('never matches a sub-transaction', () => {
      const decisions = reconcileTransactions(
        [txn(), txn({ refNumber: REF_A }), txn({ type: 'credit', refNumber: REF_B })],
        [row(7, { parentId: 1 }), row(8, { parentId: 1, refNumber: REF_A }), row(9, { parentId: 1, refNumber: REF_B })]
      )
      expect(decisions).toEqual([
        { kind: 'insert', warnings: [] },
        { kind: 'insert', warnings: [] },
        { kind: 'insert', warnings: [] },
      ])
    })
  })

  describe('rule 9: rows in one batch', () => {
    it('never matches incoming rows against each other', () => {
      const decisions = reconcileTransactions([txn({ refNumber: REF_A }), txn({ refNumber: REF_A }), txn()], [])
      expect(decisions.map((decision) => decision.kind)).toEqual(['insert', 'insert', 'insert'])
    })
  })

  describe('rule 10: deterministic', () => {
    it('gives the same result for the same input', () => {
      const incoming = [txn(), txn(), txn({ date: '2024-04-11' }), txn({ refNumber: REF_A })]
      const existing = [row(9), row(4, { date: '2024-04-11' }), row(6), row(2, { refNumber: REF_A })]
      expect(reconcileTransactions(incoming, existing)).toEqual(reconcileTransactions(incoming, existing))
    })

    it('breaks ties by incoming order, then by lowest existing id', () => {
      const decisions = reconcileTransactions([txn(), txn()], [row(9), row(4)])
      expect(decisions.map((decision) => decision.kind === 'duplicate' && decision.existingId)).toEqual([4, 9])
    })
  })

  describe('NEFT / RTGS UTR', () => {
    const UTR = 'EXMPN24096000001'

    it('warns of a transfer between two known accounts that share a UTR', () => {
      const [decision] = reconcileTransactions(
        [txn({ type: 'credit', account: '1234', refNumber: UTR })],
        [row(7, { type: 'debit', account: '5678', refNumber: UTR.toLowerCase() })]
      )
      expect(decision).toEqual({ kind: 'insert', warnings: [{ kind: 'transfer', existingId: 7 }] })
    })

    it('warns of a refund or a mismatch like a reference does', () => {
      const decisions = reconcileTransactions(
        [txn({ type: 'credit', refNumber: UTR }), txn({ amount: 300, refNumber: UTR })],
        [row(7, { refNumber: UTR })]
      )
      expect(decisions.map((decision) => decision.warnings)).toEqual([
        [{ kind: 'refund', existingId: 7 }],
        [{ kind: 'reference-mismatch', existingId: 7 }],
      ])
    })

    it('never makes a duplicate on its own', () => {
      const [decision] = reconcileTransactions(
        [txn({ refNumber: UTR, date: '2024-04-20' })],
        [row(7, { refNumber: UTR })]
      )
      expect(decision).toEqual({ kind: 'insert', warnings: [] })
    })

    it('never blocks the fallback when the UTRs differ', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: UTR })], [row(7, { refNumber: 'EXMPN24096000002' })])
      expect(decision).toMatchObject({ kind: 'duplicate', existingId: 7, confidence: 'weak' })
    })

    it('fills a blank reference with the UTR', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: UTR.toLowerCase() })], [row(7)])
      expect(decision).toMatchObject({ fill: { refNumber: UTR } })
    })
  })

  describe('fill', () => {
    it('lists blank fields the incoming row can fill', () => {
      const [decision] = reconcileTransactions(
        [txn({ account: '1234', bank: 'Sample Bank', refNumber: `0000${REF_A}` })],
        [row(7)]
      )
      expect(decision).toMatchObject({ fill: { account: '1234', bank: 'Sample Bank', refNumber: REF_A } })
    })

    it('never overwrites a field the existing row has', () => {
      const [decision] = reconcileTransactions(
        [txn({ account: '1234', bank: 'Other Bank', refNumber: REF_A })],
        [row(7, { account: '234', bank: 'Sample Bank', refNumber: REF_A })]
      )
      expect(decision.kind === 'duplicate' && decision.fill).toEqual({})
    })

    it('does not fill a weak reference', () => {
      const [decision] = reconcileTransactions([txn({ refNumber: '1234' })], [row(7)])
      expect(decision.kind === 'duplicate' && decision.fill).toEqual({})
    })
  })

  it('produces zero inserts when a batch is reconciled against its own earlier insert', () => {
    const batch: ReconcileTransaction[] = [
      txn({ refNumber: REF_A }),
      txn({ type: 'credit', refNumber: REF_A }),
      txn(),
      txn(),
      txn({ date: '2024-04-11' }),
      txn({ refNumber: '0000000000001234', account: '1234' }),
      txn({ amount: 40, refNumber: REF_B, account: '1234', bank: 'Sample Bank' }),
    ]
    const inserted = batch.map((transaction, index) => row(index + 1, transaction))

    const decisions = reconcileTransactions(batch, inserted)

    expect(decisions.filter((decision) => decision.kind === 'insert')).toHaveLength(0)
    expect(decisions.map((decision) => decision.kind === 'duplicate' && decision.existingId)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ])
  })
})
