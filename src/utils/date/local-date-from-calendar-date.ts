const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const NOON = 12

/**
 * The instant at `hour` o'clock local time on a yyyy-MM-dd day, `addDays` days later
 * (negative for earlier). Throws on text that is not a calendar date.
 *
 * Statement dates have no time; they are stored at local noon, so the day does not
 * shift when the device's time zone moves by a few hours.
 */
export function localDateFromCalendarDate(date: string, addDays = 0, hour = NOON): Date {
  const match = CALENDAR_DATE.exec(date)
  if (!match) throw new Error(`localDateFromCalendarDate: not a yyyy-MM-dd date: "${date}"`)

  const result = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + addDays, hour)
  if (Number.isNaN(result.getTime())) throw new Error(`localDateFromCalendarDate: invalid date: "${date}"`)
  return result
}
