import { cleanNarration } from './clean-narration'

describe('cleanNarration', () => {
  it('joins mid-word line breaks without adding a space', () => {
    expect(cleanNarration('UPI/DR/1/ASHA ST\nORES/UPI')).toBe('UPI/DR/1/ASHA STORES/UPI')
    expect(cleanNarration('ASHA ST\r\nORES')).toBe('ASHA STORES')
  })

  it('drops indentation after a line break', () => {
    expect(cleanNarration('SAMPLE\n   CAFE')).toBe('SAMPLECAFE')
  })

  it('collapses and trims whitespace', () => {
    expect(cleanNarration('  SAMPLE \t  CAFE  ')).toBe('SAMPLE CAFE')
  })

  it('returns empty text for blank cells', () => {
    expect(cleanNarration(null)).toBe('')
    expect(cleanNarration(undefined)).toBe('')
  })
})
