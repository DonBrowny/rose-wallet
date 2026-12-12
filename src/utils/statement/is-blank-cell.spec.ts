import { isBlankCell } from './is-blank-cell'

describe('isBlankCell', () => {
  it('treats null, undefined and whitespace as blank', () => {
    expect(isBlankCell(null)).toBe(true)
    expect(isBlankCell(undefined)).toBe(true)
    expect(isBlankCell(' \n ')).toBe(true)
  })

  it('treats text, numbers (including 0) and dates as filled', () => {
    expect(isBlankCell('x')).toBe(false)
    expect(isBlankCell(0)).toBe(false)
    expect(isBlankCell(false)).toBe(false)
    expect(isBlankCell(new Date())).toBe(false)
  })
})
