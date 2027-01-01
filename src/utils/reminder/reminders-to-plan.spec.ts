import type { Reminder } from '@/types/reminders'
import {
  DAYS_PLANNED,
  GAP_BEFORE_REMINDER,
  REMINDER_TEXT,
  reminderTitle,
  remindersToPlan,
  type ReminderFacts,
} from './reminders-to-plan'

const HOUR = 60 * 60 * 1000
const NINE_PM = { hour: 21, minute: 0 }

/** Every date is in the phone's own time zone, as Rose plans. */
const at = (year: number, month: number, day: number, hour = 21, minute = 0) =>
  new Date(year, month - 1, day, hour, minute)

/** "2026-08-20 21:00", in the phone's time zone. */
function local(ms: number): string {
  const d = new Date(ms)
  const two = (value: number) => String(value).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`
}

const moments = (reminders: Reminder[]) => reminders.map(({ at }) => local(at))

function facts(change: Partial<ReminderFacts> = {}): ReminderFacts {
  return {
    on: true,
    rhythm: 'after-3-days',
    time: NINE_PM,
    notify: 'allowed',
    smsAccess: true,
    lastScan: at(2026, 8, 14, 20, 0),
    ...change,
  }
}

const daily = (from: string, count: number, time = '21:00') => {
  const [year, month, day] = from.split('-').map(Number)
  return Array.from({ length: count }, (_, i) => local(at(year, month, day + i, ...timeParts(time)).getTime()))
}

function timeParts(time: string): [number, number] {
  const [hour, minute] = time.split(':').map(Number)
  return [hour, minute]
}

describe('remindersToPlan', () => {
  // [case, what is kept and known, now, the moments planned]
  it.each<[string, Partial<ReminderFacts>, Date, string[]]>([
    ['after 3 days: the first 9 PM 72 h after a scan at 8 PM', {}, at(2026, 8, 14, 20, 30), ['2026-08-17 21:00']],
    [
      'after 3 days: a scan at 8:59 PM is 72 h old at 8:59 PM, before 9 PM that day',
      { lastScan: at(2026, 8, 14, 20, 59) },
      at(2026, 8, 14, 21, 0),
      ['2026-08-17 21:00'],
    ],
    [
      'after 3 days: a scan at 9:01 PM is not 72 h old at 9 PM three days on, so the day after',
      { lastScan: at(2026, 8, 14, 21, 1) },
      at(2026, 8, 14, 21, 2),
      ['2026-08-18 21:00'],
    ],
    [
      'after 3 days: a scan at 9:00 PM sharp counts 72 h at 9:00 PM three days on',
      { lastScan: at(2026, 8, 14, 21, 0) },
      at(2026, 8, 14, 21, 0),
      ['2026-08-17 21:00'],
    ],
    [
      'after 3 days: still planned an hour before it',
      { lastScan: at(2026, 8, 14, 20, 59) },
      at(2026, 8, 17, 20, 0),
      ['2026-08-17 21:00'],
    ],
    [
      'after 3 days: once its moment has passed, nothing more for that gap',
      { lastScan: at(2026, 8, 14, 20, 59) },
      at(2026, 8, 17, 21, 0),
      [],
    ],
    ['after 3 days: days later, still nothing', { lastScan: at(2026, 8, 14, 20, 59) }, at(2026, 8, 30, 12, 0), []],
    [
      'after 3 days: the time changed to 7:30 AM',
      { time: { hour: 7, minute: 30 } },
      at(2026, 8, 15, 9, 0),
      ['2026-08-18 07:30'],
    ],
    [
      'after 3 days: the time changed to 11:59 PM',
      { time: { hour: 23, minute: 59 } },
      at(2026, 8, 15, 9, 0),
      ['2026-08-17 23:59'],
    ],
    [
      'after 3 days: over the end of a month',
      { lastScan: at(2026, 8, 29, 22, 0) },
      at(2026, 8, 29, 22, 5),
      ['2026-09-02 21:00'],
    ],
    [
      'after 3 days: over the end of a year',
      { lastScan: at(2026, 12, 29, 10, 0) },
      at(2026, 12, 29, 10, 5),
      ['2027-01-01 21:00'],
    ],
    [
      'after 3 days: over the end of February in a leap year',
      { lastScan: at(2028, 2, 27, 10, 0) },
      at(2028, 2, 27, 10, 5),
      ['2028-03-01 21:00'],
    ],
    [
      'every day: fourteen, from tomorrow after a scan today',
      { rhythm: 'every-day' },
      at(2026, 8, 14, 20, 30),
      daily('2026-08-15', 14),
    ],
    [
      'every day: a scan at 8:59 PM takes that day’s 9 PM away',
      { rhythm: 'every-day', lastScan: at(2026, 8, 14, 20, 59) },
      at(2026, 8, 14, 20, 59),
      daily('2026-08-15', 14),
    ],
    [
      'every day: a scan at 9:01 PM comes after that day’s 9 PM, which has passed',
      { rhythm: 'every-day', lastScan: at(2026, 8, 14, 21, 1) },
      at(2026, 8, 14, 21, 2),
      daily('2026-08-15', 14),
    ],
    [
      'every day: a day with no scan yet starts today, before the time',
      { rhythm: 'every-day', lastScan: at(2026, 8, 10, 9, 0) },
      at(2026, 8, 14, 20, 0),
      daily('2026-08-14', 14),
    ],
    [
      'every day: the time has passed today, so it starts tomorrow',
      { rhythm: 'every-day', lastScan: at(2026, 8, 10, 9, 0) },
      at(2026, 8, 14, 21, 30),
      daily('2026-08-15', 14),
    ],
    [
      'every day: the time changed to 6:15 AM',
      { rhythm: 'every-day', time: { hour: 6, minute: 15 } },
      at(2026, 8, 14, 20, 30),
      daily('2026-08-15', 14, '06:15'),
    ],
    [
      'every day: over the end of a month',
      { rhythm: 'every-day', lastScan: at(2026, 8, 25, 10, 0) },
      at(2026, 8, 25, 10, 5),
      daily('2026-08-26', 14),
    ],
    [
      'every day: over the end of a year',
      { rhythm: 'every-day', lastScan: at(2026, 12, 24, 10, 0) },
      at(2026, 12, 24, 10, 5),
      daily('2026-12-25', 14),
    ],
    ['never scanned: nothing', { lastScan: null }, at(2026, 8, 14, 20, 0), []],
    ['never scanned, every day: nothing', { lastScan: null, rhythm: 'every-day' }, at(2026, 8, 14, 20, 0), []],
    ['reminders off: nothing', { on: false }, at(2026, 8, 14, 20, 30), []],
    ['SMS access off: nothing', { smsAccess: false, rhythm: 'every-day' }, at(2026, 8, 14, 20, 30), []],
    ['SMS access not known yet: nothing', { smsAccess: undefined }, at(2026, 8, 14, 20, 30), []],
    ['notifications blocked: nothing', { notify: 'blocked', rhythm: 'every-day' }, at(2026, 8, 14, 20, 30), []],
    ['Android would still ask: nothing', { notify: 'ask' }, at(2026, 8, 14, 20, 30), []],
    ['Android’s state not known yet: nothing', { notify: undefined }, at(2026, 8, 14, 20, 30), []],
  ])('%s', (_, change, now, expected) => {
    expect(moments(remindersToPlan(facts(change), now))).toEqual(expected)
  })

  it('plans again from a changed rhythm: one reminder becomes fourteen, and back', () => {
    const now = at(2026, 8, 14, 20, 30)
    expect(remindersToPlan(facts({ rhythm: 'after-3-days' }), now)).toHaveLength(1)
    expect(remindersToPlan(facts({ rhythm: 'every-day' }), now)).toHaveLength(14)
    expect(moments(remindersToPlan(facts({ rhythm: 'after-3-days' }), now))).toEqual(['2026-08-17 21:00'])
  })

  it('has a reminder on the fourteenth day, and none on the fifteenth', () => {
    const now = at(2026, 8, 14, 20, 30)
    const planned = moments(remindersToPlan(facts({ rhythm: 'every-day' }), now))

    expect(planned).toHaveLength(DAYS_PLANNED)
    expect(planned.at(-1)).toBe('2026-08-28 21:00')
    expect(planned).not.toContain('2026-08-29 21:00')
  })

  it('leaves out the day of a scan that comes before a planned reminder: planned again after it, today has none', () => {
    const before = remindersToPlan(
      facts({ rhythm: 'every-day', lastScan: at(2026, 8, 10, 9, 0) }),
      at(2026, 8, 14, 9, 0)
    )
    expect(moments(before)[0]).toBe('2026-08-14 21:00')

    const after = remindersToPlan(
      facts({ rhythm: 'every-day', lastScan: at(2026, 8, 14, 12, 0) }),
      at(2026, 8, 14, 12, 0)
    )
    expect(moments(after)[0]).toBe('2026-08-15 21:00')
    expect(after).toHaveLength(14)
  })

  it('moves the reminder of a gap when a scan comes on the day it was planned for', () => {
    const planned = remindersToPlan(facts(), at(2026, 8, 15, 9, 0))
    expect(moments(planned)).toEqual(['2026-08-17 21:00'])

    const afterScan = remindersToPlan(facts({ lastScan: at(2026, 8, 17, 10, 0) }), at(2026, 8, 17, 10, 0))
    expect(moments(afterScan)).toEqual(['2026-08-20 21:00'])
    const lateScan = remindersToPlan(facts({ lastScan: at(2026, 8, 18, 10, 0) }), at(2026, 8, 18, 10, 0))
    expect(moments(lateScan)).toEqual(['2026-08-21 21:00'])
  })

  it('never plans a reminder of a gap before 72 hours after the scan, for a scan at any hour of the day', () => {
    for (let hour = 0; hour < 24; hour++) {
      for (const minute of [0, 1, 30, 59]) {
        const lastScan = at(2026, 8, 14, hour, minute)
        const [reminder] = remindersToPlan(facts({ lastScan }), lastScan)
        const gap = reminder.at - lastScan.getTime()
        expect(gap).toBeGreaterThanOrEqual(GAP_BEFORE_REMINDER)
        // And no later than the first chosen time after that: within a day of it.
        expect(gap).toBeLessThan(GAP_BEFORE_REMINDER + 24 * HOUR)
      }
    }
  })

  it('says only when the last scan was, with the words of the design', () => {
    const [reminder] = remindersToPlan(facts(), at(2026, 8, 14, 20, 30))

    expect(reminder.title).toBe('Last scan was on Fri, 14 Aug')
    expect(reminder.text).toBe(REMINDER_TEXT)
    expect(reminder.text).toBe('Tap to scan your bank SMS.')
  })

  it('names the year of the scan when the reminder shows in the next year, though it was planned in December', () => {
    const lastScan = at(2026, 12, 29, 10, 0)
    const [reminder] = remindersToPlan(facts({ lastScan }), at(2026, 12, 29, 10, 5))

    expect(local(reminder.at)).toBe('2027-01-01 21:00')
    expect(reminder.title).toBe('Last scan was on Tue, 29 Dec 2026')
  })

  it('leaves the year out for a reminder shown in the same year as the scan', () => {
    const planned = remindersToPlan(
      facts({ rhythm: 'every-day', lastScan: at(2026, 12, 24, 10, 0) }),
      at(2026, 12, 24, 10, 5)
    )

    expect(planned[0].title).toBe('Last scan was on Thu, 24 Dec')
    expect(planned.at(-1)?.title).toBe('Last scan was on Thu, 24 Dec 2026')
  })

  it('writes the title of the moment it shows', () => {
    expect(reminderTitle(at(2026, 8, 14), at(2026, 8, 20))).toBe('Last scan was on Fri, 14 Aug')
    expect(reminderTitle(at(2025, 8, 14), at(2026, 1, 2))).toBe('Last scan was on Thu, 14 Aug 2025')
  })
})
