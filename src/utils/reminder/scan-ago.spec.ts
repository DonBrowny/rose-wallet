import { daysAgoWords, scanAgo, scanDayWords, wholeDaysSince } from './scan-ago'

const NOW = new Date(2026, 7, 17, 21, 0)
const daysBefore = (days: number, hours = 0) => new Date(NOW.getTime() - (days * 24 + hours) * 60 * 60 * 1000)

describe('daysAgoWords', () => {
  it.each([
    [0, 'today'],
    [1, 'yesterday'],
    [2, '2 days ago'],
    [3, '3 days ago'],
    [5, '5 days ago'],
    [13, '13 days ago'],
    [14, '2 weeks ago'],
    [20, '2 weeks ago'],
    [21, '3 weeks ago'],
    [59, '8 weeks ago'],
    [60, '2 months ago'],
    [89, '2 months ago'],
    [90, '3 months ago'],
    [330, '11 months ago'],
    [364, '11 months ago'],
    [365, 'over a year ago'],
    [1000, 'over a year ago'],
  ])('%i days: %s', (days, words) => {
    expect(daysAgoWords(days)).toBe(words)
  })
})

describe('wholeDaysSince', () => {
  it('counts days of 24 hours, so 3 days is 72 hours', () => {
    expect(wholeDaysSince(daysBefore(2, 23), NOW)).toBe(2)
    expect(wholeDaysSince(daysBefore(3), NOW)).toBe(3)
    expect(wholeDaysSince(daysBefore(3, 23), NOW)).toBe(3)
  })

  it('is never below 0, also for a moment after now (a changed clock)', () => {
    expect(wholeDaysSince(new Date(NOW.getTime() + 60_000), NOW)).toBe(0)
  })
})

describe('scanAgo', () => {
  it('says the words of the count from a moment', () => {
    expect(scanAgo(daysBefore(5, 2), NOW)).toBe('5 days ago')
    expect(scanAgo(daysBefore(400), NOW)).toBe('over a year ago')
  })
})

describe('scanDayWords', () => {
  it('names the day, without the year in this year', () => {
    expect(scanDayWords(new Date(2026, 7, 14, 20, 15), NOW)).toBe('on Fri, 14 Aug')
    expect(scanDayWords(new Date(2026, 0, 1, 8), NOW)).toBe('on Thu, 1 Jan')
  })

  it('names the year of a day in another year', () => {
    expect(scanDayWords(new Date(2025, 11, 31, 23), new Date(2026, 0, 2, 9))).toBe('on Wed, 31 Dec 2025')
  })
})
