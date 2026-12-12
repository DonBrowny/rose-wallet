import { parseDateText } from './parse-date-text'

describe('parseDateText', () => {
  it('parses each supported token', () => {
    expect(parseDateText('05/04/24', 'dd/MM/yy')).toBe('2024-04-05')
    expect(parseDateText('05/04/2024', 'dd/MM/yyyy')).toBe('2024-04-05')
    expect(parseDateText('5-4-2024', 'd-M-yyyy')).toBe('2024-04-05')
    expect(parseDateText('15-11-2024', 'd-M-yyyy')).toBe('2024-11-15')
    expect(parseDateText('2024.04.05', 'yyyy.MM.dd')).toBe('2024-04-05')
  })

  it('trims the text', () => {
    expect(parseDateText('  05/04/24 ', 'dd/MM/yy')).toBe('2024-04-05')
  })

  it('is strict about the format', () => {
    expect(parseDateText('5/4/24', 'dd/MM/yy')).toBeNull()
    expect(parseDateText('05-04-24', 'dd/MM/yy')).toBeNull()
    expect(parseDateText('05/04/2024', 'dd/MM/yy')).toBeNull()
    expect(parseDateText('05/04/24 10:30', 'dd/MM/yy')).toBeNull()
    expect(parseDateText('Opening balance', 'dd/MM/yy')).toBeNull()
  })

  it('treats format punctuation literally', () => {
    expect(parseDateText('05x04x2024', 'dd.MM.yyyy')).toBeNull()
  })

  it('rejects dates that do not exist', () => {
    expect(parseDateText('31/02/2024', 'dd/MM/yyyy')).toBeNull()
    expect(parseDateText('29/02/2023', 'dd/MM/yyyy')).toBeNull()
    expect(parseDateText('00/04/2024', 'dd/MM/yyyy')).toBeNull()
    expect(parseDateText('05/13/2024', 'dd/MM/yyyy')).toBeNull()
    expect(parseDateText('29/02/2024', 'dd/MM/yyyy')).toBe('2024-02-29')
  })
})
