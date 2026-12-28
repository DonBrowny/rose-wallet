import type { PaymentDoubt } from '@/types/read-payment'
import { sharedPaymentStep, type SharedPaymentFacts } from './shared-payment-step'

type Payment = Exclude<SharedPaymentFacts['payment'], string | null>

const SURE: Payment = { status: 'completed', direction: 'paid', amount: 480, doubts: [] }

/** A payment Rose is sure of, with a place for it, that is not recorded. */
function step(payment: Partial<Payment> = {}, facts: Partial<SharedPaymentFacts> = {}) {
  return sharedPaymentStep({ payment: { ...SURE, ...payment }, recorded: null, hasPlace: true, ...facts })
}

const NO_AMOUNT = { amount: null, doubts: ['amount'] as PaymentDoubt[] }

// The table of #220: the first row that applies.
it.each([
  [
    '1, the image could not be read',
    step({}, { payment: 'unreadable' }),
    { kind: 'nothing-to-add', reason: 'unreadable' },
  ],
  ['1, no payment in it', step({}, { payment: null }), { kind: 'nothing-to-add', reason: 'no-payment' }],
  ['2, it failed', step({ status: 'failed' }), { kind: 'nothing-to-add', reason: 'failed' }],
  ['2, it is pending', step({ status: 'pending' }), { kind: 'nothing-to-add', reason: 'pending' }],
  ['2, money received', step({ direction: 'received' }), { kind: 'nothing-to-add', reason: 'received' }],
  ['3, the same in Rose', step({}, { recorded: { kind: 'same' } }), { kind: 'already-in-rose' }],
  ['4, no amount', step(NO_AMOUNT), { kind: 'no-amount' }],
  ['5, it may be one in Rose', step({}, { recorded: { kind: 'maybe' } }), { kind: 'already-recorded' }],
  ['6, Rose is sure', step(), { kind: 'added' }],
  ['7, a doubt', step({ doubts: ['date'] }), { kind: 'check' }],
  ['7, no place for it', step({}, { hasPlace: false }), { kind: 'check' }],
])('row %s', (_, found, expected) => {
  expect(found).toEqual(expected)
})

describe('the first row that applies', () => {
  it('a payment that failed is not looked for in Rose', () => {
    expect(step({ status: 'failed' }, { recorded: { kind: 'same' } })).toEqual({
      kind: 'nothing-to-add',
      reason: 'failed',
    })
  })

  it('money received that is still pending is pending', () => {
    expect(step({ status: 'pending', direction: 'received' })).toMatchObject({ reason: 'pending' })
  })

  it('the same payment is found also when Rose is not sure of what it read', () => {
    expect(step({ doubts: ['amount', 'app'] }, { recorded: { kind: 'same' } }).kind).toBe('already-in-rose')
  })

  it('a status or a direction that was not read is no reason to add nothing, and never sure', () => {
    expect(step({ status: null, direction: null, doubts: ['status', 'direction'] }).kind).toBe('check')
  })
})

it.each<PaymentDoubt>(['app', 'layout', 'amount', 'merchant', 'date', 'status', 'direction'])(
  'never adds by itself with a doubt about the %s',
  (doubt) => {
    expect(step({ doubts: [doubt] }).kind).toBe('check')
  }
)

describe('once an amount is typed', () => {
  it.each([
    ['the same in Rose', { recorded: { kind: 'same' as const } }, 'already-in-rose'],
    ['one it may be', { recorded: { kind: 'maybe' as const } }, 'already-recorded'],
    ['one Rose is sure of', {}, 'added'],
    ['one without a place', { hasPlace: false }, 'check'],
  ])('the rows from 3 on apply: %s', (_, facts, kind) => {
    expect(step(NO_AMOUNT, { ...facts, typedAmount: 480 }).kind).toBe(kind)
  })

  it('every other doubt stays', () => {
    expect(step({ amount: null, doubts: ['amount', 'merchant'] }, { typedAmount: 480 }).kind).toBe('check')
  })
})
