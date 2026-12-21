import { lastMonth, monthsAgo, recent, resolveDate, thisMonth } from './relative-date'

// Local times: the specs run in the Mac's zone, as resolveDate does in the device's.
const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s)

describe('resolveDate', () => {
  const midMonth = at(2026, 12, 20, 15, 30)

  it('puts recent ones minutes before now, rank 1 newest', () => {
    expect(resolveDate(recent(1), midMonth)).toEqual(at(2026, 12, 20, 15, 29))
    expect(resolveDate(recent(5), midMonth)).toEqual(at(2026, 12, 20, 15, 25))
  })

  it('keeps recent ones today, in rank order, just after midnight', () => {
    const justAfter = at(2026, 12, 1, 0, 2)
    const times = [1, 2, 3, 4, 5].map((rank) => resolveDate(recent(rank), justAfter).getTime())
    expect(times).toEqual([...times].sort((a, b) => b - a))
    expect(new Set(times).size).toBe(5)
    for (const time of times) expect(new Date(time).getDate()).toBe(1)
  })

  it('puts this month on its day, before today', () => {
    expect(resolveDate(thisMonth(7, '18:00'), midMonth)).toEqual(at(2026, 12, 7, 18, 0))
    expect(resolveDate(thisMonth(28, '09:00'), midMonth)).toEqual(at(2026, 12, 19, 9, 0))
  })

  it('keeps this month in this month, below every recent one, on the 1st', () => {
    const first = at(2026, 12, 1, 9, 0)
    const date = resolveDate(thisMonth(15, '23:59'), first)
    expect(date.getMonth()).toBe(11)
    expect(date.getDate()).toBe(1)
    expect(date.getTime()).toBeLessThan(resolveDate(recent(5), first).getTime())
    expect(resolveDate(thisMonth(3, '08:00'), first).getTime()).toBeLessThan(date.getTime())
  })

  it('puts last month on its day, on its last day when it is shorter', () => {
    expect(resolveDate(lastMonth(9, '18:30'), midMonth)).toEqual(at(2026, 11, 9, 18, 30))
    expect(resolveDate(lastMonth(31), at(2026, 3, 10))).toEqual(at(2026, 2, 28, 12, 0))
    expect(resolveDate(lastMonth(5, '10:00'), at(2027, 1, 3))).toEqual(at(2026, 12, 5, 10, 0))
  })

  it('counts months back over a new year', () => {
    expect(resolveDate(monthsAgo(5, 9, '18:30'), midMonth)).toEqual(at(2026, 7, 9, 18, 30))
    expect(resolveDate(monthsAgo(3, 31), at(2027, 2, 10))).toEqual(at(2026, 11, 30, 12, 0))
  })

  it('refuses a bad time or rank', () => {
    expect(() => resolveDate(thisMonth(1, '25:00'), midMonth)).toThrow('Not a time')
    expect(() => resolveDate(thisMonth(1, '9am'), midMonth)).toThrow('Not a time')
    expect(() => resolveDate(recent(0), midMonth)).toThrow('rank')
  })
})
