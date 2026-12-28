import { writtenLine, type WrittenLine } from '@/test-utils/written-reading'
import { findAccount } from './find-account'

function accountIn(...lines: WrittenLine[]) {
  const { bank, account } = findAccount(lines.map(writtenLine), 'paid')
  return { bank, account }
}

describe('findAccount', () => {
  it('at BHIM’s label', () => {
    const label = { text: 'Debited account', y: 1401, x: 118 }
    const bank = { text: 'Bank Of Baroda', y: 1459, x: 201 }
    expect(accountIn(label, bank, { text: 'XXXX4O21', y: 1506, x: 202 })).toEqual({
      bank: 'Bank Of Baroda',
      account: '4021',
    })
    expect(accountIn(label, bank)).toEqual({ bank: 'Bank Of Baroda', account: null })
  })

  it('in one line, as Google Pay has it', () => {
    expect(accountIn({ text: 'Axis Bank 4321', y: 1300 })).toEqual({ bank: 'Axis Bank', account: '4321' })
    // A bank without "Bank" in its name, known from the payer's line.
    const payer = { text: 'From: ASHA VERMA (HSBC)', y: 1700, x: 100 }
    expect(accountIn({ text: 'HSBC 4321', y: 1300 }, payer)).toEqual({ bank: 'HSBC', account: '4321' })
    expect(accountIn(payer)).toEqual({ bank: 'HSBC', account: null })
  })

  it('takes no other number for it', () => {
    const lines = [
      { text: 'To Axis Bank 4321', y: 100 },
      { text: 'Diwali 2026', y: 200 },
      { text: '+91 ooooo o1234', y: 300 },
    ]
    expect(accountIn(...lines)).toEqual({ bank: null, account: null })
  })
})
