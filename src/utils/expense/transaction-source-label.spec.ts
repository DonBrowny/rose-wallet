import { transactionSourceLabel } from './transaction-source-label'

describe('transactionSourceLabel', () => {
  it('names each source', () => {
    expect(transactionSourceLabel('sms')).toBe('SMS')
    expect(transactionSourceLabel('statement')).toBe('Bank statement')
    expect(transactionSourceLabel('email')).toBe('Email')
    expect(transactionSourceLabel('manual')).toBe('Added by you')
  })
})
