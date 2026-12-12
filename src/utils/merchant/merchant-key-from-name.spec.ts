import { merchantKeyFromName } from './merchant-key-from-name'

describe('merchantKeyFromName', () => {
  it('lowercases and collapses whitespace', () => {
    expect(merchantKeyFromName('  Sunrise   Dairy ')).toBe('sunrise dairy')
  })

  it('turns punctuation into spaces and drops apostrophes', () => {
    expect(merchantKeyFromName('Asha Stores, Pvt. Ltd.')).toBe('asha stores pvt ltd')
    expect(merchantKeyFromName("Moonbeam's Cafe")).toBe('moonbeams cafe')
    expect(merchantKeyFromName('Kite&Kettle')).toBe('kite kettle')
  })

  it('removes long digit runs but keeps short numbers in a name', () => {
    expect(merchantKeyFromName('Sample Mart 9876543210')).toBe('sample mart')
    expect(merchantKeyFromName('Shop 24 Seven')).toBe('shop 24 seven')
  })

  it('removes masked card and account numbers', () => {
    expect(merchantKeyFromName('Sample Fuel 4160XXXXXXXX1234')).toBe('sample fuel')
    expect(merchantKeyFromName('XXXX XXXX XXXX 9876 Sample Store')).toBe('sample store')
    expect(merchantKeyFromName('Paid from XX1234 to Sample Store')).toBe('paid from to sample store')
    expect(merchantKeyFromName('Card **1234 Sample Store')).toBe('card sample store')
  })

  it('leaves words that only contain an x alone', () => {
    expect(merchantKeyFromName('Xxl Sample Store 12')).toBe('xxl sample store 12')
  })

  it('gives an empty key for a name with nothing left', () => {
    expect(merchantKeyFromName('9876543210')).toBe('')
    expect(merchantKeyFromName('')).toBe('')
  })

  it('gives the same key for the same name from different sources', () => {
    expect(merchantKeyFromName('SUNRISE DAIRY')).toBe(merchantKeyFromName('Sunrise Dairy'))
  })
})
