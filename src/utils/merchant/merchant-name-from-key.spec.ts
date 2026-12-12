import { merchantNameFromKey } from './merchant-name-from-key'

describe('merchantNameFromKey', () => {
  it('capitalizes each word', () => {
    expect(merchantNameFromKey('sunrise da')).toBe('Sunrise Da')
    expect(merchantNameFromKey('7 eleven')).toBe('7 Eleven')
  })

  it('keeps a UPI handle as it is', () => {
    expect(merchantNameFromKey('shop.owner@okexmp')).toBe('shop.owner@okexmp')
  })
})
