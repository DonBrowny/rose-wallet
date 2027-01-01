import { findName, flatName, isSameName } from './same-name'

describe('isSameName', () => {
  it('counts a run of spaces or a line break as one space, and ignores capitals and the ends', () => {
    expect(isSameName('DEMO  CAFE', 'demo cafe')).toBe(true)
    expect(isSameName('DEMO        CAFE', 'DEMO CAFE')).toBe(true)
    expect(isSameName('DEMO\nCAFE', 'DEMO CAFE')).toBe(true)
    expect(isSameName('  DEMO CAFE ', 'DEMO CAFE')).toBe(true)
  })

  it('forgives only spaces', () => {
    expect(isSameName('DEMOCAFE', 'DEMO CAFE')).toBe(false)
    expect(isSameName('DEMO CAFE 2', 'DEMO CAFE')).toBe(false)
    expect(isSameName('DEMO CAFF', 'DEMO CAFE')).toBe(false)
  })

  it('flattens a name as it is compared', () => {
    expect(flatName(' DEMO \n  Cafe ')).toBe('demo cafe')
  })
})

describe('findName', () => {
  it('finds a name whatever the spaces between its words are', () => {
    const text = 'Paid to DEMO  CAFE on 01-01'
    expect(findName(text, 'demo cafe')).toEqual({ index: 8, length: 10 })
    expect(findName('to DEMO\nCAFE.', 'DEMO CAFE')).toEqual({ index: 3, length: 9 })
  })

  it('takes a bracket or a dot in the name as text, not as a rule', () => {
    expect(findName('Paid to A.B (DEMO) STORE now', 'A.B (DEMO) STORE')).toEqual({ index: 8, length: 16 })
    expect(findName('Paid to AXB DEMO STORE now', 'A.B DEMO STORE')).toBeNull()
    expect(findName('Paid to CAFE+ now', 'CAFE+')).toEqual({ index: 8, length: 5 })
  })

  it('finds nothing when the name is not there, or is only spaces', () => {
    expect(findName('Paid to DEMOCAFE', 'DEMO CAFE')).toBeNull()
    expect(findName('Paid to DEMO CAFE', '   ')).toBeNull()
  })
})
