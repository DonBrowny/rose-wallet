import { remindersOfferAgo, toOfferedFor, withOffer, type OfferFacts } from './reminders-offer'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const SCAN = new Date(2026, 7, 26, 20, 0).getTime()

function facts(change: Partial<OfferFacts> = {}): OfferFacts {
  return { scanAt: SCAN, readBefore: SCAN - 12 * DAY, everOn: false, offeredFor: [], ...change }
}

describe('remindersOfferAgo', () => {
  it.each<[string, Partial<OfferFacts>, string | null]>([
    ['a scan 12 days after the one before', {}, '12 days ago'],
    ['exactly 72 hours after it', { readBefore: SCAN - 72 * HOUR }, '3 days ago'],
    ['a minute less than 72 hours', { readBefore: SCAN - 72 * HOUR + 60 * 1000 }, null],
    ['a scan the day after', { readBefore: SCAN - DAY }, null],
    ['three weeks after', { readBefore: SCAN - 21 * DAY }, '3 weeks ago'],
    ['a first scan: none before it', { readBefore: undefined }, null],
    ['no result of a scan', { scanAt: undefined }, null],
    ['reminders on, or turned on once', { everOn: true }, null],
    ['the second time', { offeredFor: [SCAN - 30 * DAY] }, '12 days ago'],
    ['the third time', { offeredFor: [SCAN - 60 * DAY, SCAN - 30 * DAY] }, '12 days ago'],
    ['a fourth scan', { offeredFor: [SCAN - 90 * DAY, SCAN - 60 * DAY, SCAN - 30 * DAY] }, null],
    [
      'the third scan, led back to: it keeps its line',
      { offeredFor: [SCAN - 60 * DAY, SCAN - 30 * DAY, SCAN] },
      '12 days ago',
    ],
  ])('%s', (_, change, expected) => {
    expect(remindersOfferAgo(facts(change))).toBe(expected)
  })
})

describe('the kept list', () => {
  it('reads what was kept, and nothing from anything else', () => {
    expect(toOfferedFor(JSON.stringify([1, 2]))).toEqual([1, 2])
    expect(toOfferedFor(undefined)).toEqual([])
    expect(toOfferedFor('not json')).toEqual([])
    expect(toOfferedFor('{"a":1}')).toEqual([])
    expect(toOfferedFor('[1, "x", 2.5]')).toEqual([1])
  })

  it('counts a scan once, also when its result is shown again or after it was cut short and went on', () => {
    expect(withOffer([1], 2)).toEqual([1, 2])
    expect(withOffer([1, 2], 2)).toEqual([1, 2])
  })
})
