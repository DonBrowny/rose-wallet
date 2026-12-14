import { inferAmountMarkers } from './infer-amount-markers'

describe('inferAmountMarkers', () => {
  it('reads the credit and debit suffixes as written', () => {
    expect(inferAmountMarkers(['1,299.00 Dr.', '5,000.00 Cr.', '649.00', 12, null])).toEqual({
      crMarker: 'Cr.',
      drMarker: 'Dr.',
    })
  })

  it('reads a suffix with no space before it', () => {
    expect(inferAmountMarkers(['250.00CR', '100.00'])).toEqual({ crMarker: 'CR' })
  })

  it('finds nothing in plain amounts, text or currency suffixes', () => {
    expect(inferAmountMarkers(['649.00', '-299.00', 'Total', '500 INR', 'Card ending 1234 debit'])).toEqual({})
  })
})
