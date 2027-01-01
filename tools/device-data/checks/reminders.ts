// What is planned for Rose on the device, and what of Rose is in the shade (#292), as Android itself says it (dumpsys).
// After the flows of the dev screen rosewallet://dev/reminders:
//   pnpm test:screens restart-plans-reminders  then  pnpm device:data check reminders-planned
//   adb reboot, and once it has started              pnpm device:data check reminders-none
//   pnpm test:screens reminders-in-shade       then  pnpm device:data check reminder-shown
//   pnpm test:screens reminders-tap            then  pnpm device:data check reminders-none
// And after an update, before the switch is turned on (#295):
//   pnpm test:screens reminders-after-update   then  pnpm device:data check reminders-none
// And the plan of #294, after a scan with reminders on:
//   pnpm test:screens reminders-after-scan     then  pnpm device:data check reminders-after-scan
//   pnpm test:screens reminders-every-day      then  pnpm device:data check reminders-every-day
import { light } from '@/theme/light'
import { expectEqual, type Check, type DeviceDumps } from '../check-runner'

/** The action of a reminder's alarm, and the channel of its notification (Reminders.kt). */
const ACTION = 'expo.modules.rosereminders.SHOW'
const CHANNEL = 'scan-reminders'
const APP_ID = 'com.rosewallet.app'

/** How many of Rose's reminders Android has an alarm for. The statistics of alarms that went off have no `tag=`. */
export function plannedAlarms(dump = ''): number {
  return dump.split('\n').filter((line) => line.trim() === `tag=*walarm*:${ACTION}`).length
}

export interface ShadeNotification {
  channel: string
  title: string
  text: string
  /** As Android writes it: 0xff234e4b. */
  color: string
}

/** Rose's notifications on the channel of scan reminders, in the shade now. Not the ones that were there before. */
export function remindersInShade(dump = ''): ShadeNotification[] {
  // Android leaves the list out when the shade is empty. It ends where the next part of the dump starts, at a line with
  // less indent than its records.
  const [, list = ''] = dump.split(/^ *Notification List:$/m)
  const records = list
    .split(/^ {0,3}\S/m)[0]
    .split('NotificationRecord(')
    .slice(1)
  return records
    .filter((record) => record.includes(`pkg=${APP_ID} `))
    .map((record) => ({
      channel: /Notification\(channel=(\S+)/.exec(record)?.[1] ?? '',
      title: /android\.title=\w+ \((.*)\)$/m.exec(record)?.[1] ?? '',
      text: /android\.text=\w+ \((.*)\)$/m.exec(record)?.[1] ?? '',
      color: /\bcolor=(0x[0-9a-f]{8})\b/.exec(record)?.[1] ?? '',
    }))
    .filter((notification) => notification.channel === CHANNEL)
}

const counts = (dumps: DeviceDumps) => ({
  alarms: plannedAlarms(dumps.alarms),
  inShade: remindersInShade(dumps.notifications).length,
})

export const remindersNone: Check = {
  name: 'reminders-none',
  description: 'Nothing of Rose’s is planned with Android, and no reminder of Rose’s is in the shade.',
  setup: 'run reminders-tap.yaml, or restart the phone after restart-plans-reminders.yaml',
  dumps: ['alarms', 'notifications'],
  run: (_, __, dumps) => [expectEqual('no alarm and no notification', counts(dumps), { alarms: 0, inShade: 0 })],
}

export const remindersPlanned: Check = {
  name: 'reminders-planned',
  description: 'Android has the alarms of the two reminders that restart-plans-reminders planned an hour ahead.',
  setup: 'run restart-plans-reminders.yaml',
  dumps: ['alarms', 'notifications'],
  run: (_, __, dumps) => [
    expectEqual('two alarms, nothing in the shade yet', counts(dumps), { alarms: 2, inShade: 0 }),
  ],
}

/** Light's brand as Android writes a colour: what the app gives when it plans, in every theme. */
export const BRAND_ARGB = `0xff${light.colors.brand.slice(1).toLowerCase()}`

export const reminderShown: Check = {
  name: 'reminder-shown',
  description: 'One reminder of Rose’s is in the shade, the second one planned, and nothing more is planned.',
  setup: 'run reminders-in-shade.yaml',
  dumps: ['alarms', 'notifications'],
  run: (_, __, dumps) => [
    expectEqual('nothing more planned', plannedAlarms(dumps.alarms), 0),
    expectEqual('the second reminder, alone, in Light’s brand', remindersInShade(dumps.notifications), [
      { channel: CHANNEL, title: 'Test reminder two', text: 'Made up for a flow', color: BRAND_ARGB },
    ]),
  ],
}

/**
 * The moments Android will set off Rose's alarms at, by what dumpsys alarm says of each pending one (`Alarm{… origWhen
 * <ms> …}` before its tag), in order.
 */
export function plannedTriggers(dump = ''): number[] {
  const pattern =
    /Alarm\{\S+ type \d+ origWhen (\d+) whenElapsed \S+ com\.rosewallet\.app\}\s*\n\s*tag=\*walarm\*:(\S+)/g
  return [...dump.matchAll(pattern)]
    .filter(([, , tag]) => tag === ACTION)
    .map(([, when]) => Number(when))
    .sort((a, b) => a - b)
}

/**
 * A reminder's alarm is set an hour before its moment when that is more than 140 minutes ahead, so that the window
 * Android gives it ends at the moment (AlarmTime.kt).
 */
export const ALARM_EARLY_BY = 60 * 60 * 1000

/** "+0530" as minutes east of UTC. */
export function zoneMinutes(zone = ''): number {
  const [, sign, hours, minutes] = /([+-])(\d{2})(\d{2})/.exec(zone) ?? []
  if (!sign) throw new Error(`No time zone in "${zone}"`)
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes))
}

/** A moment as the phone's clock shows it: "2027-01-04 21:00". */
export function onPhoneClock(ms: number, zone: string): string {
  return new Date(ms + zoneMinutes(zone) * 60_000).toISOString().slice(0, 16).replace('T', ' ')
}

const HOUR = 60 * 60 * 1000

/** The moments of the reminders Android has an alarm for, on the phone's clock. */
const reminderMoments = (dumps: DeviceDumps) =>
  plannedTriggers(dumps.alarms).map((trigger) => onPhoneClock(trigger + ALARM_EARLY_BY, dumps.zone ?? ''))

export function checkAfterScan(dumps: DeviceDumps, now: number) {
  const triggers = plannedTriggers(dumps.alarms)
  const moments = reminderMoments(dumps)
  const ahead = triggers.map((trigger) => trigger + ALARM_EARLY_BY - now)
  return [
    expectEqual('one reminder planned, nothing in the shade', counts(dumps), { alarms: 1, inShade: 0 }),
    expectEqual(
      'at 9:00 PM on the phone’s clock',
      moments.map((moment) => moment.slice(11)),
      ['21:00']
    ),
    expectEqual(
      'three days after the scan: 72 to 96 hours ahead',
      ahead.map((ms) => ms > 71 * HOUR && ms <= 96 * HOUR),
      [true]
    ),
  ]
}

export function checkEveryDay(dumps: DeviceDumps, now: number) {
  const moments = reminderMoments(dumps)
  const days = moments.map((moment) => Date.parse(`${moment.slice(0, 10)}T00:00:00Z`) / (24 * HOUR))
  const first = plannedTriggers(dumps.alarms)[0] + ALARM_EARLY_BY - now
  return [
    expectEqual('fourteen reminders planned, nothing in the shade', counts(dumps), { alarms: 14, inShade: 0 }),
    expectEqual(
      'each at 9:00 PM on the phone’s clock',
      moments.map((moment) => moment.slice(11)),
      Array(14).fill('21:00')
    ),
    expectEqual(
      'on fourteen days one after the other',
      days.map((day) => day - days[0]),
      Array.from({ length: 14 }, (_, i) => i)
    ),
    expectEqual('the first within two days', first > 0 && first <= 48 * HOUR, true),
  ]
}

export const remindersAfterScan: Check = {
  name: 'reminders-after-scan',
  description:
    'After a scan, with "After 3 days without a scan" at 9:00 PM: one reminder, three days ahead, at 9:00 PM.',
  setup: 'run reminders-after-scan.yaml',
  dumps: ['alarms', 'notifications', 'zone'],
  run: (_, __, dumps) => checkAfterScan(dumps, Date.now()),
}

export const remindersEveryDay: Check = {
  name: 'reminders-every-day',
  description: 'After a scan, with "Every day" at 9:00 PM: fourteen reminders, one each day from tomorrow, at 9:00 PM.',
  setup: 'run reminders-every-day.yaml',
  dumps: ['alarms', 'notifications', 'zone'],
  run: (_, __, dumps) => checkEveryDay(dumps, Date.now()),
}
