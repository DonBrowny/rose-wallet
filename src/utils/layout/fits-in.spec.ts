import { fitsIn, needsShort } from './fits-in'

describe('fitsIn', () => {
  it('compares a width with the room for it', () => {
    expect(fitsIn(58, 66)).toBe(true)
    expect(fitsIn(66, 66)).toBe(true)
    expect(fitsIn(71, 66)).toBe(false)
  })

  // A view's edges are rounded to pixels, so a box round a text can come out a pixel narrower than the text.
  it('takes no notice of a pixel', () => {
    expect(fitsIn(66.3, 66)).toBe(true)
    expect(fitsIn(67, 66)).toBe(false)
  })

  it('says yes until both are measured', () => {
    expect(fitsIn(0, 66)).toBe(true)
    expect(fitsIn(71, 0)).toBe(true)
  })
})

describe('needsShort', () => {
  it('is for a text that does not fit, when the short one is narrower', () => {
    expect(needsShort(71, 51, 66)).toBe(true)
    expect(needsShort(71, 51, 80)).toBe(false)
    // It need not fit either: it shrinks less than the whole one would.
    expect(needsShort(94, 70, 66)).toBe(true)
  })

  it('keeps the whole text when the short one is as wide or wider', () => {
    expect(needsShort(58, 62, 54)).toBe(false)
    expect(needsShort(58, 58, 54)).toBe(false)
  })

  it('says no until all is measured', () => {
    expect(needsShort(0, 0, 0)).toBe(false)
    expect(needsShort(0, 51, 66)).toBe(false)
  })
})
