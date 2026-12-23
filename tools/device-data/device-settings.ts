// The settings of the phone a screen flow can ask for with a `# device:` or `# then:` line. The runner makes them with
// `adb shell` and puts back what was there. Only the commands and their answers: the specs need no device.

import { APP_ID } from '../gallery/gallery-cli'
import { cleaningUp } from './clean-up'

const NAVBAR_OVERLAY = 'com.android.internal.systemui.navbar'

interface DeviceSetting {
  /** The values a flow may ask for. */
  values: RegExp
  read: string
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
  /** Navigation by three buttons, or by gestures, where the bar has no buttons to colour. */
  nav: {
    values: /^(threebutton|gestural)$/,
    read: 'cmd overlay list android',
    parse: (answer) => /^\[x\] com\.android\.internal\.systemui\.navbar\.(\w+)\s*$/m.exec(answer)?.[1],
    write: (value) => `cmd overlay enable-exclusive --category ${NAVBAR_OVERLAY}.${value}`,
  },
  /**
   * Whether Android lets the app read messages (its app-op), with the permission still granted. With `ignore` a read
   * fails. Not by disabling the app that holds the messages: it holds the SIM and network data too.
   */
  sms: {
    values: /^(allow|ignore)$/,
    read: `cmd appops get ${APP_ID} READ_SMS`,
    // The app's own mode. When nobody has set it there is no such line, and the mode is Android's default: allow.
    // The mode of its user id (`Uid mode: READ_SMS: …`) follows the permission, and is not changed here.
    parse: (answer) => {
      const mode = /^READ_SMS: (\w+)/m.exec(answer)?.[1]
      const isUnset = /^(No operations\.|Uid mode: READ_SMS: )/m.test(answer)
      return mode ?? (isUnset ? 'allow' : undefined)
    },
    write: (value) => `cmd appops set ${APP_ID} READ_SMS ${value}`,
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
    const commands = left.map((name) => `adb shell ${settingOf(name).write(before[name]!)}`)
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
