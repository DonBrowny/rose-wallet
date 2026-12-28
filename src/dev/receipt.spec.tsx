import { render, screen } from '@testing-library/react-native'
import { receiptOf, type Receipt } from './receipt'
import { ReceiptView } from './receipt-view'

const NOW = new Date(2026, 11, 28, 18, 5)
const texts = ({ heading, amount, summary, lines, foot }: Receipt) => [
  ...heading,
  amount ?? '',
  ...summary,
  ...lines.flatMap(({ label, values }) => [label, ...values]),
  ...foot,
]

describe('receiptOf', () => {
  it('draws Google Pay’s layout, with whole rupees and its date of today', () => {
    const receipt = receiptOf(
      { app: 'gpay', to: 'Book Nook', amount: '145000', time: '21:05', ref: '012345678901' },
      NOW
    )

    expect(texts(receipt)).toEqual(
      expect.arrayContaining([
        'To Book Nook',
        '₹1,45,000',
        'Completed',
        '28 Dec 2026, 9:05 pm',
        'Demo Bank 0000',
        'UPI reference number',
        '012345678901',
        'To: BOOK NOOK',
        'POWERED BY UPI',
      ])
    )
  })

  it('draws BHIM’s layout, with paise and its own way to write a date', () => {
    const receipt = receiptOf({ app: 'bhim', amount: '735', daysAgo: '6', time: '00:08', remarks: 'Lunch' }, NOW)

    expect(texts(receipt)).toEqual(
      expect.arrayContaining(['Paid', '₹735.00', '22nd Dec 26, 12:08 am', 'Lunch', 'XXXX0000', 'Process details'])
    )
  })

  it.each([
    ['1', '1st'],
    ['3', '3rd'],
    ['11', '11th'],
    ['13', '13th'],
    ['21', '21st'],
    ['30', '30th'],
  ])('writes day %s as %s', (day, written) => {
    const receipt = receiptOf({ app: 'bhim', daysAgo: '0' }, new Date(2026, 11, Number(day), 12))

    expect(texts(receipt)).toContain(`${written} Dec 26, 09:12 am`)
  })

  it('counts days back over a month and a year', () => {
    expect(texts(receiptOf({ app: 'gpay', daysAgo: '28' }, NOW))).toContain('30 Nov 2026, 9:12 am')
    expect(texts(receiptOf({ app: 'gpay', daysAgo: '1' }, new Date(2027, 0, 1)))).toContain('31 Dec 2026, 9:12 am')
  })

  it('keeps the paise of an amount that has some in Google Pay', () => {
    expect(receiptOf({ app: 'gpay', amount: '312.5' }, NOW).amount).toBe('₹312.50')
  })

  it.each(['gpay', 'bhim'])('leaves out a date that nobody can read in %s', (app) => {
    expect(texts(receiptOf({ app }, NOW)).join()).toMatch(/Dec/)
    expect(texts(receiptOf({ app, daysAgo: 'smudged' }, NOW)).join()).not.toMatch(/Dec|\d [ap]m/)
  })

  it('has a bar in place of an amount that nobody can read', async () => {
    const receipt = receiptOf({ app: 'gpay', amount: 'smudged' }, NOW)
    expect(receipt.amount).toBeNull()
    await render(<ReceiptView receipt={receipt} />)
    expect(screen.getByTestId('receipt-smudge')).toBeTruthy()
    expect(screen.queryByText(/₹/)).toBeNull()
  })

  it('refuses what it cannot draw', () => {
    expect(() => receiptOf({ app: 'phonepe' }, NOW)).toThrow('app must be one of gpay, bhim, not "phonepe".')
    expect(() => receiptOf({ app: 'gpay', amount: '-5' }, NOW)).toThrow('amount must be a number above 0')
    expect(() => receiptOf({ app: 'gpay', daysAgo: 'x' }, NOW)).toThrow('daysAgo must be')
    expect(() => receiptOf({ app: 'gpay', time: '9:12' }, NOW)).toThrow('time must be like 09:12')
  })
})

it.each(['gpay', 'bhim'])('shows every line of %s once, and a button only when asked for one', async (app) => {
  const receipt = receiptOf({ app }, NOW)
  await render(<ReceiptView receipt={receipt} />)

  for (const text of texts(receipt).filter((each) => each && each !== receipt.amount)) {
    expect(screen.getByText(text!)).toBeTruthy()
  }
  // Drawn one character at a time.
  expect(screen.getByLabelText(receipt.amount!)).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
})
