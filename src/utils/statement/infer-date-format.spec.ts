import { inferDateFormat } from './infer-date-format'

describe('inferDateFormat', () => {
  it.each([
    ['a day above 12 first, 2-digit year', ['02/04/24', '13/04/24'], 'dd/MM/yy'],
    ['a day above 12 first, 4-digit year, dashes', ['15-03-2024', '05-03-2024'], 'dd-MM-yyyy'],
    ['a day above 12 second', ['04/15/2024', '04/02/2024'], 'MM/dd/yyyy'],
    ['dots', ['13.04.2024'], 'dd.MM.yyyy'],
    ['one-digit parts', ['2/4/2024', '13/12/2024'], 'd/M/yyyy'],
    ['one-digit month only', ['02/4/24', '13/12/24'], 'dd/M/yy'],
    ['year first', ['2024-04-02', '2024-04-13'], 'yyyy-MM-dd'],
    ['year first, day before month', ['2024-13-04'], 'yyyy-dd-MM'],
  ])('reads %s', (_label, values, format) => {
    expect(inferDateFormat(values)).toEqual({ kind: 'format', format })
  })

  it('reports when no day above 12 decides the order, day first listed first', () => {
    expect(inferDateFormat(['02/04/24', '05/04/24', '12/04/24'])).toEqual({
      kind: 'ambiguous',
      formats: ['dd/MM/yy', 'MM/dd/yy'],
    })
    expect(inferDateFormat(['01-04-2024'])).toEqual({ kind: 'ambiguous', formats: ['dd-MM-yyyy', 'MM-dd-yyyy'] })
  })

  it('ignores blanks, separators, totals and real dates among text dates', () => {
    expect(
      inferDateFormat([null, '', '********', 'Total', 10000, new Date(2024, 3, 3), ' 15-03-2024 ', 45374])
    ).toEqual({ kind: 'format', format: 'dd-MM-yyyy' })
  })

  it('reports native dates when every date cell is a Date or an Excel serial', () => {
    expect(inferDateFormat([new Date(2024, 3, 3), 45374, null, 'Total'])).toEqual({
      kind: 'native',
      format: 'dd/MM/yyyy',
    })
  })

  it.each([
    ['no-dates', [null, 'Total', '********', 250]],
    ['mixed-formats', ['02/04/24', '13-04-24']],
    ['mixed-formats', ['02/04/24', '13/04/2024']],
    ['mixed-formats', ['2024/04/02', '13/04/2024']],
    ['invalid-dates', ['13/04/24', '04/13/24']],
    ['invalid-dates', ['31/02/24']],
    ['invalid-dates', ['13/04/202']],
  ])('reports %s for %p', (reason, values) => {
    expect(inferDateFormat(values)).toEqual({ kind: 'unknown', reason })
  })
})
