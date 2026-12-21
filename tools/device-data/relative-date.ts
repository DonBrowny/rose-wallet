// Seed dates are relative to the moment the seed is loaded, in the device's time zone (the loader sets TZ
// to it). Pure: the caller passes `now`.
//
// The rules keep two things true on any day of the month:
// - everything a seed puts in this month stays in this month, on a day up to today, so "See all N" and the
//   month's totals are the same whatever the day;
// - the `recent` expenses are the newest, in rank order, so Home's recent rows are always the same.

export type RelativeDate =
  /** Today, among the newest: rank 1 is the newest. A few minutes before the load time. */
  | { kind: 'recent'; rank: number }
  /** This month, on `day`, before today (on the 1st, early on the 1st, before every `recent` one). */
  | { kind: 'this-month'; day: number; time?: string }
  /** `months` months ago, on `day` (the month's last day when it has fewer days). */
  | { kind: 'months-ago'; months: number; day: number; time?: string }

export const recent = (rank: number): RelativeDate => ({ kind: 'recent', rank })
export const thisMonth = (day: number, time?: string): RelativeDate => ({ kind: 'this-month', day, time })
export const monthsAgo = (months: number, day: number, time?: string): RelativeDate => ({
  kind: 'months-ago',
  months,
  day,
  time,
})
export const lastMonth = (day: number, time?: string): RelativeDate => monthsAgo(1, day, time)

const MINUTE = 60_000
const SECOND = 1000
/** Ranks 1 to 59 fit in the first minute of the day, which is where they go just after midnight. */
const MAX_RANK = 59

function parseTime(time = '12:00'): { hours: number; minutes: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time)
  if (!match) throw new Error(`Not a time: "${time}". Use HH:MM.`)
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) throw new Error(`Not a time: "${time}".`)
  return { hours, minutes }
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function daysIn(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

/** The moment a relative date stands for, given the load time. */
export function resolveDate(at: RelativeDate, now: Date): Date {
  const today = startOfDay(now)

  switch (at.kind) {
    case 'recent': {
      if (!Number.isInteger(at.rank) || at.rank < 1 || at.rank > MAX_RANK) {
        throw new Error(`recent(${at.rank}): the rank is 1 to ${MAX_RANK}.`)
      }
      // `rank` minutes ago; just after midnight, in today's first minute instead. Both fall as the rank grows.
      return new Date(Math.max(now.getTime() - at.rank * MINUTE, today.getTime() + (60 - at.rank) * SECOND))
    }
    case 'this-month': {
      const { hours, minutes } = parseTime(at.time)
      if (now.getDate() === 1) {
        // Nothing is before today in this month: early today, in the first minute's first seconds, below every
        // `recent` one. The time of day keeps their order.
        return new Date(today.getTime() + Math.floor(((hours * 60 + minutes) / 1440) * 50) * SECOND)
      }
      const day = Math.max(1, Math.min(at.day, now.getDate() - 1))
      return new Date(now.getFullYear(), now.getMonth(), day, hours, minutes)
    }
    case 'months-ago': {
      const { hours, minutes } = parseTime(at.time)
      const year = now.getFullYear()
      const month = now.getMonth() - at.months
      const day = Math.max(1, Math.min(at.day, daysIn(year, month)))
      return new Date(year, month, day, hours, minutes)
    }
  }
}
