import { hdfcSavingsRows } from '@/utils/statement/fixtures/statement-fixtures'
import { cellText, columnSamples } from './cell-text'

describe('cellText', () => {
  it('shows cells as one line of text', () => {
    expect(cellText(new Date(2026, 2, 5))).toBe('5 Mar 2026')
    expect(cellText(1250.5)).toBe('1250.5')
    expect(cellText('  UPI/DR/123\n ASHA  ST ')).toBe('UPI/DR/123 ASHA ST')
    expect(cellText(null)).toBe('')
    expect(cellText(new Date(Number.NaN))).toBe('')
  })
})

describe('columnSamples', () => {
  it('takes the first values below the header, skipping blanks and separator rows', () => {
    expect(columnSamples(hdfcSavingsRows, 6, 0)).toEqual(['02/04/24', '05/04/24', '12/04/24'])
    expect(columnSamples(hdfcSavingsRows, 6, 4, 2)).toEqual(['250', '1,500.00'])
  })
})
