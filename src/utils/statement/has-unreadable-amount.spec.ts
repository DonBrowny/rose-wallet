import { hasUnreadableAmount } from './has-unreadable-amount'

describe('hasUnreadableAmount', () => {
  const bankIndex = { date: 0, narration: 1, debit: 2, credit: 3 }
  const cardIndex = { date: 0, narration: 1, amount: 2 }

  it('flags amount cells holding text with digits', () => {
    expect(hasUnreadableAmount([null, null, '1,299.00 Dr.'], cardIndex)).toBe(true)
    expect(hasUnreadableAmount([null, null, null, '50 USD'], bankIndex)).toBe(true)
  })

  it('ignores blanks, placeholders and non-amount columns', () => {
    expect(hasUnreadableAmount([null, null, null, null], bankIndex)).toBe(false)
    expect(hasUnreadableAmount([null, null, '-', ''], bankIndex)).toBe(false)
    expect(hasUnreadableAmount(['01/04/2024', 'REF 123', null, null], bankIndex)).toBe(false)
  })
})
