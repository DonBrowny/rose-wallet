// What is planned for Rose on the device, and what of Rose is in the shade (#292), as Android itself says it (dumpsys).
// After the flows of the dev screen rosewallet://dev/reminders:
//   pnpm test:screens restart-plans-reminders  then  pnpm device:data check reminders-planned
//   adb reboot, and once it has started              pnpm device:data check reminders-none
//   pnpm test:screens reminders-in-shade       then  pnpm device:data check reminder-shown
//   pnpm test:screens reminders-tap            then  pnpm device:data check reminders-none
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
