import { merchantKeyFromName } from './merchant-key-from-name'
import { merchantKeyFromNarration } from './merchant-key-from-narration'
import { suggestMerchants, type AliasCandidate } from './suggest-merchants'

const ALIASES: AliasCandidate[] = [
  { aliasKey: 'sunrise dairy', merchantId: 1 },
  { aliasKey: 'asha stores', merchantId: 2 },
  { aliasKey: 'sunset bakery', merchantId: 3 },
  { aliasKey: 'moon dairy', merchantId: 4 },
  { aliasKey: 'kite kettle', merchantId: 5 },
]

function suggestedIds(key: string, aliases = ALIASES): number[] {
  return suggestMerchants(key, aliases).map((s) => s.merchantId)
}

describe('suggestMerchants', () => {
  it('suggests the full name for a truncated statement key', () => {
    expect(suggestedIds('sunrise da')).toEqual([1])
    expect(suggestedIds('asha sto')).toEqual([2])
  })

  it('matches a prefix in either direction', () => {
    const [suggestion] = suggestMerchants('sunrise dairy', [{ aliasKey: 'sunrise da', merchantId: 7 }])
    expect(suggestion).toMatchObject({ merchantId: 7, aliasKey: 'sunrise da', reason: 'prefix' })
  })

  it('links an SBI narration key to the SMS name key', () => {
    const smsAliases = [
      { aliasKey: merchantKeyFromName('Sunrise Dairy'), merchantId: 1 },
      { aliasKey: merchantKeyFromName('Asha Stores'), merchantId: 2 },
    ]
    const debit = merchantKeyFromNarration(
      'WDL TFR UPI/DR/412345678902/SUNRISE DA/UTIB/gpay-12345/NO R 0000012345678 AT 00001 SAMPLE NAGAR'
    )
    const credit = merchantKeyFromNarration(
      'DEP TFR UPI/CR/412345678903/ASHA STO/SBIN/ashast0123/UPI 0000012345678 AT 00001 SAMPLE NAGAR'
    )
    expect(suggestedIds(debit ?? '', smsAliases)).toEqual([1])
    expect(suggestedIds(credit ?? '', smsAliases)).toEqual([2])
  })

  it('does not suggest unrelated keys', () => {
    expect(suggestedIds('sunset deli')).toEqual([])
    expect(suggestedIds('moonbeam cafe')).toEqual([])
    expect(suggestedIds('kite')).toEqual([])
  })

  it('needs at least 5 characters for a prefix match', () => {
    expect(suggestedIds('asha', [{ aliasKey: 'asha stores', merchantId: 2 }])).toEqual([])
    expect(suggestedIds('asha ', [{ aliasKey: 'asha stores', merchantId: 2 }])).toEqual([2])
  })

  it('suggests a close spelling that is not a prefix', () => {
    const [suggestion] = suggestMerchants('sunrise dairyy', [{ aliasKey: 'sunrise daily', merchantId: 8 }])
    expect(suggestion).toMatchObject({ merchantId: 8, reason: 'similar' })
    expect(suggestion.score).toBeGreaterThanOrEqual(0.8)
  })

  it('gives one suggestion per merchant, from its best alias, best first', () => {
    const aliases = [
      { aliasKey: 'sunrise dairy farm', merchantId: 1 },
      { aliasKey: 'sunrise dairy', merchantId: 1 },
      { aliasKey: 'sunrise dai', merchantId: 9 },
    ]
    const suggestions = suggestMerchants('sunrise dairy', aliases)
    expect(suggestions.map((s) => [s.merchantId, s.aliasKey])).toEqual([
      [1, 'sunrise dairy'],
      [9, 'sunrise dai'],
    ])
    expect(suggestions[0].score).toBe(1)
  })

  it('suggests the merchant a UPI handle is named after, and one handle of a shop for another', () => {
    const swiggy = [{ aliasKey: 'swiggy', merchantId: 1 }]
    expect(suggestedIds('swiggy@icici', swiggy)).toEqual([1])
    expect(suggestedIds('swiggy stores', [{ aliasKey: 'swiggy@icici', merchantId: 1 }])).toEqual([1])
    expect(suggestedIds('swiggy@icici', [{ aliasKey: 'swiggy@ybl', merchantId: 1 }])).toEqual([1])
  })

  it.each([
    ['9876543210@ybl', '9876543211@ybl'],
    ['paytmqr281005050101@paytm', 'paytmqr281005050102@paytm'],
    ['paytmqr281005050101@paytm', 'paytm'],
    ['q123456789@ybl', 'q123456780@ybl'],
    ['9876543210', '9876543211'],
    ['a/c xx1234', 'a/c xx1235'],
    ['ram@okhdfcbank', 'sita@okhdfcbank'],
  ])('never suggests %s for %s, or the other way round', (one, other) => {
    expect(suggestedIds(one, [{ aliasKey: other, merchantId: 1 }])).toEqual([])
    expect(suggestedIds(other, [{ aliasKey: one, merchantId: 1 }])).toEqual([])
  })

  it('returns nothing for an empty key', () => {
    expect(suggestMerchants('', ALIASES)).toEqual([])
  })
})
