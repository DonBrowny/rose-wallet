import { formatMessageDates, formatScanTime } from './format-dates'

const NOW = new Date(2026, 7, 18, 9, 30)

describe('formatMessageDates', () => {
  it.each([
    [new Date(2026, 4, 20), new Date(2026, 7, 18), '20 May – 18 Aug'],
    [new Date(2026, 7, 18, 8), new Date(2026, 7, 18, 9), '18 Aug'],
    [new Date(2025, 11, 30), new Date(2026, 0, 2), '30 Dec 2025 – 2 Jan 2026'],
    [new Date(2025, 2, 2), new Date(2025, 2, 31), '2 Mar – 31 Mar 2025'],
  ])('%p to %p', (from, to, text) => {
    expect(formatMessageDates(from, to, NOW)).toBe(text)
  })
})

describe('formatScanTime', () => {
  it('gives the day and the time, with the year only when it is another', () => {
    expect(formatScanTime(new Date(2026, 7, 18, 6, 2), NOW)).toBe('18 Aug, 6:02 AM')
    expect(formatScanTime(new Date(2025, 11, 31, 18, 5), NOW)).toBe('31 Dec 2025, 6:05 PM')
  })
})
