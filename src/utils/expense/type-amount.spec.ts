import { cleanTypedAmount, formatTypedAmount, typeAmount, type AmountKey } from './type-amount'

function type(...keys: AmountKey[]) {
  return keys.reduce(typeAmount, '')
}

describe('typeAmount', () => {
  it('adds digits and a decimal point', () => {
    expect(type('4', '8', '0')).toBe('480')
    expect(type('4', '5', '.', '5', '0')).toBe('45.50')
  })

  it('starts a decimal with a zero', () => {
    expect(type('.', '5')).toBe('0.5')
  })

  it('has no leading zeros', () => {
    expect(type('0')).toBe('')
    expect(type('0', '0', '7')).toBe('7')
  })

  it('takes one point, two decimals and eight digits', () => {
    expect(type('1', '.', '2', '.', '3', '4')).toBe('1.23')
    expect(type('1', '2', '3', '4', '5', '6', '7', '8', '9')).toBe('12345678')
    expect(type('1', '2', '3', '4', '5', '6', '7', '8', '.', '9', '9', '9')).toBe('12345678.99')
  })

  it('deletes the last key, and clears it all', () => {
    expect(typeAmount('45.5', 'delete')).toBe('45.')
    expect(typeAmount('0.', 'delete')).toBe('')
    expect(typeAmount('', 'delete')).toBe('')
    expect(typeAmount('45.5', 'clear')).toBe('')
  })
})

describe('cleanTypedAmount', () => {
  it.each([
    ['', ''],
    ['480', '480'],
    ['1,245', '1245'],
    ['0480', '480'],
    ['.5', '0.5'],
    ['12.505', '12.50'],
    ['1.2.3', '1.23'],
    ['-₹ 48 0', '480'],
    ['123456789', '12345678'],
  ])('keeps of "%s" what the keypad could type: "%s"', (text, amount) => {
    expect(cleanTypedAmount(text)).toBe(amount)
  })
})

describe('formatTypedAmount', () => {
  it.each([
    ['', '0'],
    ['480', '480'],
    ['123456', '1,23,456'],
    ['1234.', '1,234.'],
    ['12.50', '12.50'],
    ['0.0', '0.0'],
    ['99999999.99', '9,99,99,999.99'],
  ])('shows %p as %s', (typed, shown) => {
    expect(formatTypedAmount(typed)).toBe(shown)
  })
})
