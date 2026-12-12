import { parseDateCell } from './parse-date-cell'

describe('parseDateCell', () => {
  it('reads text in the template format', () => {
    expect(parseDateCell('05/04/24', 'dd/MM/yy')).toBe('2024-04-05')
  })

  it('reads a Date at local midnight as that calendar day', () => {
    expect(parseDateCell(new Date(2024, 3, 5), 'dd/MM/yy')).toBe('2024-04-05')
  })

  it('reads a Date at UTC midnight as that calendar day', () => {
    expect(parseDateCell(new Date(Date.UTC(2024, 3, 5)), 'dd/MM/yy')).toBe('2024-04-05')
  })

  it('reads an Excel serial number, ignoring the time fraction', () => {
    expect(parseDateCell(45292, 'dd/MM/yy')).toBe('2024-01-01')
    expect(parseDateCell(45292.75, 'dd/MM/yy')).toBe('2024-01-01')
  })

  it('rejects numbers outside the sane serial range', () => {
    expect(parseDateCell(10000, 'dd/MM/yy')).toBeNull()
    expect(parseDateCell(60001, 'dd/MM/yy')).toBeNull()
    expect(parseDateCell(Number.NaN, 'dd/MM/yy')).toBeNull()
  })

  it('rejects blanks, invalid Dates and other values', () => {
    expect(parseDateCell(null, 'dd/MM/yy')).toBeNull()
    expect(parseDateCell(undefined, 'dd/MM/yy')).toBeNull()
    expect(parseDateCell('  ', 'dd/MM/yy')).toBeNull()
    expect(parseDateCell(true, 'dd/MM/yy')).toBeNull()
    expect(parseDateCell(new Date('nope'), 'dd/MM/yy')).toBeNull()
  })
})
