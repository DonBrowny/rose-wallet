import { aroundTime, formatReminderTime, scanReminderRow, type ScanReminderRowState } from './scan-reminder-words'

const NBSP = '\u00A0'

describe('formatReminderTime', () => {
  it.each([
    [21, 0, `9:00${NBSP}PM`],
    [9, 5, `9:05${NBSP}AM`],
    [0, 30, `12:30${NBSP}AM`],
    [12, 0, `12:00${NBSP}PM`],
    [23, 59, `11:59${NBSP}PM`],
  ])('%i:%i is %s', (hour, minute, time) => {
    expect(formatReminderTime(hour, minute)).toBe(time)
  })

  it('never breaks the time from its AM or PM', () => {
    expect(formatReminderTime(21, 0)).not.toMatch(/ /)
    expect(aroundTime(formatReminderTime(21, 0))).toBe(`Around 9:00${NBSP}PM`)
  })
})

describe('scanReminderRow', () => {
  const time = formatReminderTime(21, 0)

  it.each<[ScanReminderRowState, string, string, string]>([
    ['off', 'A notification when a scan is due', 'Off', 'neutral'],
    ['after-3-days', `After 3 days without a scan, around ${time}`, 'On', 'positive'],
    ['every-day', `Every day, around ${time}`, 'On', 'positive'],
    ['blocked', 'Android is blocking Rose’s notifications', 'Blocked', 'warning'],
    ['paused', 'Waiting for SMS access', 'Paused', 'neutral'],
  ])('%s: “%s”, %s in %s', (state, subtitle, label, tone) => {
    expect(scanReminderRow(state, time)).toEqual({ subtitle, badge: { label, tone } })
  })
})
