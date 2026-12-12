import { cleanNarration } from './clean-narration'

describe('cleanNarration', () => {
  it('joins mid-word line breaks without adding a space', () => {
    expect(cleanNarration('UPI/DR/1/ASHA ST\nORES/UPI')).toBe('UPI/DR/1/ASHA STORES/UPI')
    expect(cleanNarration('ASHA ST\r\nORES')).toBe('ASHA STORES')
  })

  it('drops the one-space line padding SBI adds, even inside a word', () => {
    expect(cleanNarration(' WDL TFR   UPI/DR/412345678901/SUNRISE DA/UTIB/gpa\n y-12345/NO R')).toBe(
      'WDL TFR UPI/DR/412345678901/SUNRISE DA/UTIB/gpay-12345/NO R'
    )
  })

  it('keeps a real space at the break', () => {
    expect(cleanNarration('SAMPLE \n CAFE')).toBe('SAMPLE CAFE')
    expect(cleanNarration('SAMPLE\n   CAFE')).toBe('SAMPLE CAFE')
  })

  it('collapses and trims whitespace', () => {
    expect(cleanNarration('  SAMPLE \t  CAFE  ')).toBe('SAMPLE CAFE')
  })

  it('returns empty text for blank cells', () => {
    expect(cleanNarration(null)).toBe('')
    expect(cleanNarration(undefined)).toBe('')
  })
})
