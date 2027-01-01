import { DatabaseSync } from 'node:sqlite'
import { runCheck } from '../check-runner'
import {
  ALARM_EARLY_BY,
  BRAND_ARGB,
  checkAfterScan,
  checkEveryDay,
  onPhoneClock,
  plannedAlarms,
  plannedTriggers,
  reminderShown,
  remindersInShade,
  remindersNone,
  remindersPlanned,
} from './reminders'

// Shortened from what dumpsys says on the Pixel 9 (Android 15), with the made-up reminders of the dev screen.
const alarm = (
  when: string
) => `    RTC_WAKEUP #2: Alarm{c9dfb5a type 0 origWhen 1798753163525 whenElapsed 1429264 com.rosewallet.app}
      tag=*walarm*:expo.modules.rosereminders.SHOW
      type=RTC_WAKEUP origWhen=${when} window=0 repeatInterval=0 count=0 flags=0x20
      whenElapsed=+153ms maxWhenElapsed=+153ms`

/** What dumpsys alarm says of alarms that went off already: no `tag=`. */
const STATISTICS = `  Top Alarms:
    +22ms running, 3 wakeups, 3 alarms: u0a667:com.rosewallet.app
      *walarm*:expo.modules.rosereminders.SHOW
  u0a667:com.rosewallet.app +22ms running, 3 wakeups:
    +22ms 3 wakes 3 alarms, last -3s313ms:
      *walarm*:expo.modules.rosereminders.SHOW`

const alarms = (...pending: string[]) => `Current Alarm Manager state:
  Pending alarm batches: ${pending.length}
${pending.join('\n')}
    RTC #3: Alarm{23ef681 type 1 origWhen 1798753166525 whenElapsed 1432154 android}
      tag=*alarm*:android.intent.action.TIME_TICK
${STATISTICS}`

const record = (
  pkg: string,
  channel: string,
  title: string
) => `    NotificationRecord(0x0a87d1b6: pkg=${pkg} user=UserHandle{0} id=1 tag=scan-reminder importance=3 key=0|${pkg}|1|scan-reminder|10667: Notification(channel=${channel} shortcut=null contentView=null vibrate=null sound=null defaults=0 flags=AUTO_CANCEL color=0xff234e4b category=reminder vis=PUBLIC))
      uid=10667 userId=0
      notification=
            color=0xff234e4b
            extras={
                android.title=String (${title})
                android.text=String (Made up for a flow)
                android.showWhen=Boolean (true)
            }
      mImportance=DEFAULT
  `

const shade = (...records: string[]) => `Current Notification Manager state:
${records.length ? `  Notification List:\n${records.join('\n')}` : ''}
  mMaxPackageEnqueueRate=5.0

  Notification attention state:
      mSoundNotificationKey=0|com.rosewallet.app|1|scan-reminder|10667
  Ranking Config:
      AppSettings: com.rosewallet.app (10667) importance=NONE userSet=false
        NotificationChannel{mId='scan-reminders', mName=Scan reminders, mImportance=3}`

const ROSE = 'com.rosewallet.app'

describe('plannedAlarms', () => {
  it('counts Rose’s pending reminders, and not the statistics of those that went off', () => {
    expect(plannedAlarms(alarms(alarm('2027-01-01 04:09:23.525'), alarm('2027-01-01 04:09:26.525')))).toBe(2)
    expect(plannedAlarms(alarms())).toBe(0)
    expect(plannedAlarms()).toBe(0)
  })
})

describe('remindersInShade', () => {
  it('reads Rose’s reminder in the shade: channel, title, text and colour', () => {
    expect(remindersInShade(shade(record(ROSE, 'scan-reminders', 'Test reminder two')))).toEqual([
      { channel: 'scan-reminders', title: 'Test reminder two', text: 'Made up for a flow', color: '0xff234e4b' },
    ])
  })

  it('leaves out another app’s notification, and one of Rose’s on another channel', () => {
    const dump = shade(
      record('com.android.vending', 'scan-reminders', 'Not ours'),
      record(ROSE, 'other', 'Another channel'),
      record(ROSE, 'scan-reminders', 'Ours')
    )

    expect(remindersInShade(dump).map((notification) => notification.title)).toEqual(['Ours'])
  })

  it('finds none in an empty shade, where Android leaves the list out, nor in Rose’s settings below it', () => {
    expect(remindersInShade(shade())).toEqual([])
    expect(remindersInShade()).toEqual([])
  })
})

describe('the checks', () => {
  const db = new DatabaseSync(':memory:')
  afterAll(() => db.close())

  it('says that Light’s brand is the colour of a reminder', () => {
    expect(BRAND_ARGB).toBe('0xff234e4b')
  })

  it('reminders-none passes with nothing planned or shown, and fails on either', () => {
    expect(runCheck(remindersNone, db, {}, { alarms: alarms(), notifications: shade() }).passed).toBe(true)
    expect(runCheck(remindersNone, db, {}, { alarms: alarms(alarm('x')), notifications: shade() }).passed).toBe(false)
    expect(
      runCheck(remindersNone, db, {}, { alarms: alarms(), notifications: shade(record(ROSE, 'scan-reminders', 'A')) })
        .passed
    ).toBe(false)
  })

  it('reminders-planned passes with two alarms and an empty shade', () => {
    const dumps = { alarms: alarms(alarm('a'), alarm('b')), notifications: shade() }

    expect(runCheck(remindersPlanned, db, {}, dumps).passed).toBe(true)
    expect(runCheck(remindersPlanned, db, {}, { ...dumps, alarms: alarms(alarm('a')) }).passed).toBe(false)
  })

  it('reminder-shown passes with the second reminder alone in the shade, and nothing more planned', () => {
    const dumps = { alarms: alarms(), notifications: shade(record(ROSE, 'scan-reminders', 'Test reminder two')) }

    expect(runCheck(reminderShown, db, {}, dumps).passed).toBe(true)
    expect(
      runCheck(
        reminderShown,
        db,
        {},
        {
          ...dumps,
          notifications: shade(record(ROSE, 'scan-reminders', 'Test reminder one')),
        }
      ).passed
    ).toBe(false)
    expect(runCheck(reminderShown, db, {}, { ...dumps, alarms: alarms(alarm('a')) }).passed).toBe(false)
  })
})

describe('the plan of #294', () => {
  const HOUR = 60 * 60 * 1000
  // 2027-01-01 10:00 in India (+0530).
  const NOW = Date.UTC(2027, 0, 1, 4, 30)
  const NINE_PM = (day: number) => Date.UTC(2027, 0, day, 15, 30)
  const pending = (moment: number) =>
    `    RTC_WAKEUP #2: Alarm{c9dfb5a type 0 origWhen ${moment - ALARM_EARLY_BY} whenElapsed 1429264 com.rosewallet.app}
      tag=*walarm*:expo.modules.rosereminders.SHOW
      type=RTC_WAKEUP origWhen=2027-01-04 20:00:00.000 window=-1 repeatInterval=0 count=0 flags=0x20`
  const dumps = (...moments: number[]) => ({
    alarms: alarms(...moments.map(pending)),
    notifications: shade(),
    zone: '+0530\n',
  })
  const passes = (assertions: { pass: boolean }[]) => assertions.map(({ pass }) => pass)

  it('reads when each of Rose’s alarms goes off, and only Rose’s', () => {
    expect(plannedTriggers(dumps(NINE_PM(5), NINE_PM(4)).alarms)).toEqual([
      NINE_PM(4) - ALARM_EARLY_BY,
      NINE_PM(5) - ALARM_EARLY_BY,
    ])
    expect(onPhoneClock(NINE_PM(4), '+0530')).toBe('2027-01-04 21:00')
    expect(onPhoneClock(NINE_PM(4), '-0800')).toBe('2027-01-04 07:30')
  })

  it('passes one reminder three days after the scan, at 9:00 PM', () => {
    expect(passes(checkAfterScan(dumps(NINE_PM(4)), NOW))).toEqual([true, true, true])
  })

  it('fails a reminder at another time, or too soon, or two', () => {
    expect(passes(checkAfterScan(dumps(NINE_PM(4) - HOUR), NOW))[1]).toBe(false)
    expect(passes(checkAfterScan(dumps(NINE_PM(3)), NOW))[2]).toBe(false)
    expect(passes(checkAfterScan(dumps(NINE_PM(4), NINE_PM(5)), NOW))[0]).toBe(false)
  })

  it('passes fourteen at 9:00 PM on fourteen days from tomorrow, and fails thirteen or a day left out', () => {
    const days = Array.from({ length: 14 }, (_, i) => NINE_PM(2 + i))
    expect(passes(checkEveryDay(dumps(...days), NOW))).toEqual([true, true, true, true])
    expect(passes(checkEveryDay(dumps(...days.slice(1)), NOW))[0]).toBe(false)
    expect(passes(checkEveryDay(dumps(...days.slice(0, 13), NINE_PM(17)), NOW))[2]).toBe(false)
  })
})
