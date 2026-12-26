import { merchantNamed, searchMerchants, similarMerchants } from './find-merchants'

const SWIGGY = { id: 1, name: 'Swiggy', otherNames: ['bundl technologies'] }
const INSTAMART = { id: 2, name: 'SWIGGY INSTAMART', otherNames: [] }
const OLD_SWIGGY = { id: 3, name: 'SWIGGY', otherNames: [] }
const DOMINOS = { id: 4, name: 'Domino’s Pizza', otherNames: [] }
const HANDLE = { id: 5, name: '9876543210@ybl', otherNames: [] }
const ALL = [SWIGGY, INSTAMART, OLD_SWIGGY, DOMINOS, HANDLE]

const found = (typed: string) => searchMerchants(typed, ALL).map(({ merchant }) => merchant.id)

describe('searchMerchants', () => {
  it('finds a part of a name in any capitals, in the order given, and all with nothing typed', () => {
    expect(found(' swig')).toEqual([1, 2, 3])
    expect(found('mart')).toEqual([2])
    expect(found('98765')).toEqual([5])
    expect(found('zepto')).toEqual([])
    expect(found('  ')).toEqual([1, 2, 3, 4, 5])
  })

  it('needs no apostrophe', () => {
    expect(found('dominos')).toEqual([4])
    expect(found("domino's")).toEqual([4])
    expect(found('’')).toEqual([4])
  })

  it('finds one by another name of it, and says which', () => {
    expect(searchMerchants('bundl', ALL)).toEqual([{ merchant: SWIGGY, otherName: 'Bundl Technologies' }])
  })
})

describe('similarMerchants', () => {
  it('gives the others with a name like one of its names, the likeliest first', () => {
    expect(similarMerchants(SWIGGY, ALL)).toEqual([OLD_SWIGGY, INSTAMART])
    expect(similarMerchants(OLD_SWIGGY, ALL)).toEqual([SWIGGY, INSTAMART])
    const bundl = { id: 6, name: 'Bundl Tech', otherNames: [] }
    expect(similarMerchants(bundl, ALL)).toEqual([SWIGGY])
  })

  it('gives none for a phone number', () => {
    expect(similarMerchants(HANDLE, [...ALL, { id: 7, name: '9876543211@ybl', otherNames: [] }])).toEqual([])
  })
})

describe('merchantNamed', () => {
  it('finds the other merchant with the name, or with it among its other names', () => {
    expect(merchantNamed('swiggy ', ALL, 3)).toBe(SWIGGY)
    expect(merchantNamed('Swiggy', ALL, 1)).toBe(OLD_SWIGGY)
    expect(merchantNamed('Bundl Technologies', ALL, 3)).toBe(SWIGGY)
    expect(merchantNamed('Bundl Technologies', ALL, 1)).toBeUndefined()
    expect(merchantNamed('Zepto', ALL, 1)).toBeUndefined()
    expect(merchantNamed('Unknown', ALL, 1)).toBeUndefined()
  })
})
