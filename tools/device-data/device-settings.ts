// The settings of the phone a screen flow can ask for with a `# device:` or `# then:` line. The runner makes them with
// `adb shell` and puts back what was there. Only the commands and their answers: the specs need no device.

import { APP_ID } from '../gallery/gallery-cli'
import { cleaningUp } from './clean-up'
import { DB_PATH } from './device-data-cli'

const READ_SMS = 'android.permission.READ_SMS'
const POST_NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS'
/** Where modules/rose-reminders remembers that it has asked (Asking.kt). */
const ASKED_FILE = 'shared_prefs/rose-reminders.xml'
/** SCREENSHOTS_FOLDER in src/services/screenshots/screenshot-folders.ts. */
const SCREENSHOTS = 'no_backup/screenshots'
const CAMERA_APP = 'com.android.camera2'
const NAVBAR_OVERLAY = 'com.android.internal.systemui.navbar'

interface DeviceSetting {
  /** The values a flow may ask for. */
  values: RegExp
  read: string
  /** Made only after the flow's seed is loaded: the loader could not do its work with it. */
  afterSeed?: boolean
  /** The value in the answer to `read`, as `write` takes it. undefined when it is not there. */
  parse: (answer: string) => string | undefined
  write: (value: string) => string
}

/** What `settings get` answers for a setting nobody has changed. */
const NOT_SET = 'null'

const DEVICE_SETTINGS = {
  /** The phone's dark mode. */
  night: {
    values: /^(yes|no)$/,
    read: 'cmd uimode night',
    parse: (answer) => /^Night mode: (yes|no|auto)\b/m.exec(answer)?.[1],
    write: (value) => `cmd uimode night ${value}`,
  },
  /** Font size: 1.0 is the default. Android makes the app's window again when it changes. */
  font: {
    values: /^\d\.\d+$/,
    read: 'settings get system font_scale',
    parse: (answer) => /^(null|\d+(\.\d+)?)$/.exec(answer.trim())?.[1],
    write: (value) =>
      value === NOT_SET ? 'settings delete system font_scale' : `settings put system font_scale ${value}`,
  },
  /**
   * Pixels to 160 dp, which says how many dp the screen is wide: the Pixel 9's 1080 pixels are 411 dp at its own 420, and
   * 360 dp at 480.
   */
  density: {
    values: /^\d{3}$/,
    read: 'wm density',
    parse: (answer) =>
      /^Override density: (\d+)/m.exec(answer)?.[1] ?? (/^Physical density: \d+/m.test(answer) ? 'reset' : undefined),
    write: (value) => `wm density ${value}`,
  },
  /** Navigation by three buttons, or by gestures, where the bar has no buttons to colour. */
  nav: {
    values: /^(threebutton|gestural)$/,
    read: 'cmd overlay list android',
    parse: (answer) => /^\[x\] com\.android\.internal\.systemui\.navbar\.(\w+)\s*$/m.exec(answer)?.[1],
    write: (value) => `cmd overlay enable-exclusive --category ${NAVBAR_OVERLAY}.${value}`,
  },
  /** Flight mode. Metro still reaches the app, through adb. */
  flight: {
    values: /^(on|off)$/,
    read: 'cmd connectivity airplane-mode',
    parse: (answer) => ({ enabled: 'on', disabled: 'off' })[answer.trim()],
    write: (value) => `cmd connectivity airplane-mode ${value === 'on' ? 'enable' : 'disable'}`,
  },
  /**
   * Whether Android lets the app read messages (its app-op), with the permission still granted. With `ignore` a read
   * fails. Not by disabling the app that holds the messages: it holds the SIM and network data too.
   *
   * Tried on Android 15: only the mode of the app's user id counts, and setting the package's own does nothing, without
   * an error. Without the permission that mode always reads `ignore`, and granting it makes it `allow`. So the
   * permission is granted first; loading a seed after that leaves the mode alone.
   */
  sms: {
    values: /^(allow|ignore)$/,
    read: `dumpsys package ${APP_ID} | grep -m1 'READ_SMS: granted='; cmd appops get ${APP_ID} READ_SMS`,
    parse: (answer) => {
      const isGranted = /READ_SMS: granted=(true|false)/.exec(answer)?.[1]
      if (!isGranted) return undefined
      if (isGranted === 'false') return 'allow'
      return /^Uid mode: READ_SMS: (\w+)/m.exec(answer)?.[1] ?? 'allow'
    },
    write: (value) => `pm grant ${APP_ID} ${READ_SMS} && cmd appops set --uid ${APP_ID} READ_SMS ${value}`,
  },
  /**
   * Whether the app can open its database. With `locked` nobody may read or write the file, so opening it fails; what is
   * in it stays. An app that has it open already does not notice. Needs a debug build (`run-as`).
   */
  database: {
    values: /^(open|locked)$/,
    afterSeed: true,
    read: `run-as ${APP_ID} id -u`,
    // Always put back as `open`, whatever a run that was killed has left: no seed can be loaded into a locked one.
    parse: (answer) => (/^\d+$/.test(answer.trim()) ? 'open' : undefined),
    write: (value) => `run-as ${APP_ID} chmod ${value === 'locked' ? '000' : '600'} ${DB_PATH}`,
  },
  /**
   * Whether the app can store a screenshot. With `locked` nothing new can be made in its folder, so an expense from one
   * can't be saved, as on a phone with no room. Needs a debug build (`run-as`).
   */
  screenshots: {
    values: /^(open|locked)$/,
    afterSeed: true,
    read: `run-as ${APP_ID} id -u`,
    parse: (answer) => (/^\d+$/.test(answer.trim()) ? 'open' : undefined),
    write: (value) =>
      `run-as ${APP_ID} mkdir -p ${SCREENSHOTS} && run-as ${APP_ID} chmod ${value === 'locked' ? '500' : '700'} ${SCREENSHOTS}`,
  },
  /** The emulator's camera app. With `off` no app answers when Rose asks for a photo, as on a phone without one. */
  camera: {
    values: /^(on|off)$/,
    read: `pm list packages -d ${CAMERA_APP}; pm list packages -e ${CAMERA_APP}`,
    // Always put back as `on`, whatever a run that was killed has left.
    parse: (answer) => (answer.includes(`package:${CAMERA_APP}`) ? 'on' : undefined),
    write: (value) => (value === 'off' ? `pm disable-user --user 0 ${CAMERA_APP}` : `pm enable ${CAMERA_APP}`),
  },
  /**
   * "Don't keep activities" of Android's developer options: with `dropped`, a window that is not in front is destroyed at
   * once, and made again when the user comes back to it. The app's process lives on.
   *
   * Tried on Android 15: the setting alone does nothing before the next start of the phone, so this calls what the
   * developer options call. Its number is another one in another Android, so it is called in this one only, and then the
   * setting says whether it was the right call.
   */
  windows: {
    values: /^(kept|dropped)$/,
    read: 'settings get global always_finish_activities',
    parse: (answer) => ({ null: 'kept', '0': 'kept', '1': 'dropped' })[answer.trim()],
    write: (value) => {
      const on = value === 'dropped' ? 1 : 0
      const isAndroid15 = '[ "$(getprop ro.build.version.sdk)" = 35 ]'
      return `${isAndroid15} && service call activity 43 i32 ${on} && [ "$(settings get global always_finish_activities)" = ${on} ]`
    },
  },
  /**
   * Whether Rose may notify (#292): `allowed`, `ask` (as after an install: Android asks at Rose's first question) or
   * `blocked` (the user said "Don't allow" twice, or turned notifications off for Rose). Android 13 and later. Taking the
   * permission away ends the app's process, so it is made before the seed is loaded. `ask` also has Rose forget that it
   * asked, or it would take Android's silence for a refusal.
   */
  notify: {
    values: /^(allowed|ask|blocked)$/,
    read: `dumpsys package ${APP_ID} | grep -m1 '${POST_NOTIFICATIONS}: granted='`,
    parse: (answer) => {
      const granted = /POST_NOTIFICATIONS: granted=(true|false)/.exec(answer)?.[1]
      if (!granted) return undefined
      if (granted === 'true') return 'allowed'
      return /\bUSER_FIXED\b/.test(answer) ? 'blocked' : 'ask'
    },
    write: (value) =>
      ({
        allowed: `pm grant ${APP_ID} ${POST_NOTIFICATIONS}`,
        ask: `pm revoke ${APP_ID} ${POST_NOTIFICATIONS}; pm clear-permission-flags ${APP_ID} ${POST_NOTIFICATIONS} user-set user-fixed && run-as ${APP_ID} rm -f ${ASKED_FILE}`,
        blocked: `pm revoke ${APP_ID} ${POST_NOTIFICATIONS}; pm set-permission-flags ${APP_ID} ${POST_NOTIFICATIONS} user-set user-fixed`,
      })[value]!,
  },
  /** The phone's clock in 12 or 24 hours. Unset, it follows the language: 12 hours in English (US). */
  clock: {
    values: /^(12|24)$/,
    read: 'settings get system time_12_24',
    parse: (answer) => /^(null|12|24)$/.exec(answer.trim())?.[1],
    write: (value) =>
      value === NOT_SET ? 'settings delete system time_12_24' : `settings put system time_12_24 ${value}`,
  },
  /**
   * `ended`: Android ends the app's process behind another app, as it does when the phone is short of memory. What is on
   * the screen stays, and so does the app's place under it. Only for a `# then:` line. There is nothing to put back.
   */
  app: {
    values: /^ended$/,
    read: 'echo running',
    parse: () => 'running',
    write: (value) => (value === 'ended' ? `am kill ${APP_ID}` : 'true'),
  },
} satisfies Record<string, DeviceSetting>

export type DeviceSettingName = keyof typeof DEVICE_SETTINGS
export type DeviceSettings = Partial<Record<DeviceSettingName, string>>

const settingOf = (name: DeviceSettingName): DeviceSetting => DEVICE_SETTINGS[name]
const namesOf = (settings: DeviceSettings) => Object.keys(settings) as DeviceSettingName[]

/** `night=yes nav=threebutton`. Throws on a setting or a value it does not know. */
export function parseDeviceSettings(text: string): DeviceSettings {
  const settings: DeviceSettings = {}
  for (const part of text.trim().split(/\s+/)) {
    const [name, value = ''] = part.split('=')
    if (!Object.hasOwn(DEVICE_SETTINGS, name) || !settingOf(name as DeviceSettingName).values.test(value)) {
      throw new Error(`Unknown device setting "${part}".`)
    }
    settings[name as DeviceSettingName] = value
  }
  return settings
}

/** The settings to make before the flow's seed is loaded, or the ones to make after it. */
export function settingsForStage(settings: DeviceSettings, stage: 'before-seed' | 'after-seed'): DeviceSettings {
  const isAfter = stage === 'after-seed'
  return Object.fromEntries(
    namesOf(settings)
      .filter((name) => (settingOf(name).afterSeed ?? false) === isAfter)
      .map((name) => [name, settings[name]])
  )
}

/** Runs a command on the device, and gives its answer. */
export type Shell = (command: string) => string

/** What the device has now for each of these settings. Throws when it cannot tell: then it could not be put back. */
export function readDeviceSettings(shell: Shell, names: readonly DeviceSettingName[]): DeviceSettings {
  return Object.fromEntries(
    [...new Set(names)].map((name) => {
      const { read, parse } = settingOf(name)
      const answer = shell(read)
      const value = parse(answer)
      if (!value) throw new Error(`Could not read the device's ${name} setting: ${answer.trim()}`)
      return [name, value]
    })
  )
}

export function writeDeviceSettings(shell: Shell, settings: DeviceSettings): void {
  for (const name of namesOf(settings)) shell(settingOf(name).write(settings[name]!))
}

/** A second Ctrl-C stops the adb command that is putting a setting back: it is tried again. */
const RESTORE_TRIES = 3

/** Puts the settings back. One that fails does not keep the others from it; it says which were not. */
function restoreDeviceSettings(shell: Shell, before: DeviceSettings): void {
  function restore(name: DeviceSettingName): boolean {
    for (let tries = 0; tries < RESTORE_TRIES; tries += 1) {
      try {
        writeDeviceSettings(shell, { [name]: before[name] })
        return true
      } catch {
        // Tried again, or reported below.
      }
    }
    return false
  }

  const left = namesOf(before).filter((name) => !restore(name))
  if (left.length) {
    // Quoted, so the Mac's shell passes all of it on: it would run what comes after a `&&` itself.
    const commands = left.map((name) => `adb shell '${settingOf(name).write(before[name]!)}'`)
    throw new Error(`Could not put the emulator's settings back. Do it with:\n${commands.join('\n')}`)
  }
}

/** Runs `work`, which may change the settings it names, and puts them back as they were on every way out. */
export async function withDeviceSettingsRestored<T>(
  shell: Shell,
  names: readonly DeviceSettingName[],
  work: () => Promise<T>
): Promise<T> {
  const before = readDeviceSettings(shell, names)
  return cleaningUp(() => restoreDeviceSettings(shell, before), work)
}
