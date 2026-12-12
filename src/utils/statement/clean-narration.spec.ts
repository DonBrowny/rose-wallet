import { cleanNarration } from './clean-narration'

describe('cleanNarration', () => {
  it('joins mid-word line breaks without adding a space', () => {
    expect(cleanNarration('UPI/DR/1/ASHA ST\nORES/UPI')).toBe('UPI/DR/1/ASHA STORES/UPI')
    expect(cleanNarration('ASHA ST\r\nORES')).toBe('ASHA STORES')
  })

  it('keeps a space that sits next to a line break (wrap at a word boundary)', () => {
    expect(cleanNarration('UPI/DR/1/SAMPLE CAFE/EXMP/UPI\n X-12345/SAMPLE')).toBe(
      'UPI/DR/1/SAMPLE CAFE/EXMP/UPI X-12345/SAMPLE'
    )
    expect(cleanNarration('SAMPLE \nCAFE')).toBe('SAMPLE CAFE')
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
