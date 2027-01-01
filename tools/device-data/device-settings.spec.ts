import {
  parseDeviceSettings,
  readDeviceSettings,
  settingsForStage,
  withDeviceSettingsRestored,
  writeDeviceSettings,
} from './device-settings'
import { SCREENSHOTS_FOLDER } from '@/services/screenshots/screenshot-folders'

const OVERLAYS = `android
[ ] com.android.internal.systemui.navbar.threebutton
[x] com.android.internal.systemui.navbar.gestural
[ ] com.android.theme.font.notoserifsource
`

/** A phone in light mode, with gestures, whose font size nobody has changed. */
function phone(answers: Record<string, string> = {}) {
  const known: Record<string, string> = {
    'cmd uimode night': 'Night mode: no\n',
    'settings get system font_scale': 'null\n',
    'cmd overlay list android': OVERLAYS,
    'wm density': 'Physical density: 420\n',
    ...answers,
  }
  return jest.fn((command: string) => known[command] ?? '')
}

describe('parseDeviceSettings', () => {
  it('reads each setting', () => {
    expect(parseDeviceSettings('night=yes font=1.3 density=480 nav=threebutton sms=ignore')).toEqual({
      night: 'yes',
      font: '1.3',
      density: '480',
      nav: 'threebutton',
      sms: 'ignore',
    })
  })

  it.each(['night=maybe', 'font=big', 'font=1.3;reboot', 'density=48', 'nav', 'volume=3', 'sms=off', 'toString=yes'])(
    'refuses %s',
    (text) => {
      expect(() => parseDeviceSettings(text)).toThrow(`Unknown device setting "${text}".`)
    }
  )
})

describe('readDeviceSettings', () => {
  it('reads what the phone has, only for the settings asked for', () => {
    const shell = phone()

    expect(readDeviceSettings(shell, ['night', 'font', 'nav', 'night'])).toEqual({
      night: 'no',
      font: 'null',
      nav: 'gestural',
    })
    expect(shell).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['Physical density: 420\n', 'reset'],
    ['Physical density: 420\nOverride density: 480\n', '480'],
  ])('knows a density that was changed from the screen’s own: %j', (answer, density) => {
    expect(readDeviceSettings(phone({ 'wm density': answer }), ['density'])).toEqual({ density })
    expect(() => readDeviceSettings(phone({ 'wm density': '' }), ['density'])).toThrow('density setting')
  })

  it('refuses a setting it cannot read, which it could not put back', () => {
    expect(() => readDeviceSettings(phone({ 'cmd overlay list android': 'android\n' }), ['nav'])).toThrow(
      "Could not read the device's nav setting: android"
    )
  })
})

describe('the sms setting', () => {
  const GET =
    "dumpsys package com.rosewallet.app | grep -m1 'READ_SMS: granted='; cmd appops get com.rosewallet.app READ_SMS"
  const set = (mode: string) =>
    `pm grant com.rosewallet.app android.permission.READ_SMS && cmd appops set --uid com.rosewallet.app READ_SMS ${mode}`
  const granted = (isGranted: boolean) =>
    `        android.permission.READ_SMS: granted=${isGranted}, flags=[ USER_SENSITIVE_WHEN_GRANTED]\n`

  // The answers of the Pixel_9 (Android 15).
  it.each([
    [
      'ignore when it is blocked',
      `${granted(true)}Uid mode: READ_SMS: ignore\nREAD_SMS: allow; time=+1s ago\n`,
      'ignore',
    ],
    ['allow when it is not', `${granted(true)}READ_SMS: allow; time=+1s ago\n`, 'allow'],
    ['allow when it was never used', `${granted(true)}No operations.\nDefault mode: allow\n`, 'allow'],
    // It is `ignore` only because the permission is missing: put back, that would block the app once it has it.
    ['allow without the permission', `${granted(false)}Uid mode: READ_SMS: ignore\n`, 'allow'],
  ])('reads %s', (_, answer, mode) => {
    expect(readDeviceSettings(phone({ [GET]: answer }), ['sms'])).toEqual({ sms: mode })
  })

  it('refuses to go on when the app is not there', () => {
    const shell = phone({ [GET]: 'Error: No UID for com.rosewallet.app in user 0' })
    expect(() => readDeviceSettings(shell, ['sms'])).toThrow("Could not read the device's sms setting")
  })

  it('is put back when the work fails', async () => {
    const shell = phone({ [GET]: `${granted(true)}READ_SMS: allow; time=+1s ago\n` })
    const work = withDeviceSettingsRestored(shell, ['sms'], async () => {
      writeDeviceSettings(shell, { sms: 'ignore' })
      throw new Error('flow failed')
    })

    await expect(work).rejects.toThrow('flow failed')
    expect(shell.mock.calls.map(([command]) => command)).toEqual([GET, set('ignore'), set('allow')])
  })

  it('is quoted when it has to be put back by hand: the Mac would run what comes after the && itself', async () => {
    const shell = phone({ [GET]: `${granted(true)}READ_SMS: allow; time=+1s ago\n` })
    shell.mockImplementation((command) => {
      if (command === set('allow')) throw new Error('device offline')
      return `${granted(true)}READ_SMS: allow; time=+1s ago\n`
    })

    await expect(withDeviceSettingsRestored(shell, ['sms'], async () => 0)).rejects.toThrow(
      `Do it with:\nadb shell '${set('allow')}'`
    )
  })
})

describe('the database setting', () => {
  const ID = 'run-as com.rosewallet.app id -u'
  const chmod = (mode: string) => `run-as com.rosewallet.app chmod ${mode} files/SQLite/rose_wallet`

  it('locks the file, and opens it again when the work fails', async () => {
    const shell = phone({ [ID]: '10210\n' })
    const work = withDeviceSettingsRestored(shell, ['database'], async () => {
      writeDeviceSettings(shell, parseDeviceSettings('database=locked'))
      throw new Error('flow failed')
    })

    await expect(work).rejects.toThrow('flow failed')
    expect(shell.mock.calls.map(([command]) => command)).toEqual([ID, chmod('000'), chmod('600')])
  })

  it('refuses to go on without a debug build', () => {
    const shell = phone({ [ID]: 'run-as: package not debuggable: com.rosewallet.app' })
    expect(() => readDeviceSettings(shell, ['database'])).toThrow("Could not read the device's database setting")
  })

  it('is made after the seed is loaded, the others before', () => {
    const settings = parseDeviceSettings('night=yes database=locked')

    expect(settingsForStage(settings, 'before-seed')).toEqual({ night: 'yes' })
    expect(settingsForStage(settings, 'after-seed')).toEqual({ database: 'locked' })
  })
})

it('locks the folder of the screenshots, which may not be there yet, and opens it again', async () => {
  const run = 'run-as com.rosewallet.app'
  const chmod = (mode: string) =>
    `${run} mkdir -p no_backup/${SCREENSHOTS_FOLDER} && ${run} chmod ${mode} no_backup/${SCREENSHOTS_FOLDER}`
  const shell = phone({ [`${run} id -u`]: '10210\n' })
  await withDeviceSettingsRestored(shell, ['screenshots'], async () =>
    writeDeviceSettings(shell, parseDeviceSettings('screenshots=locked'))
  )
  expect(shell.mock.calls.map(([command]) => command)).toEqual([`${run} id -u`, chmod('500'), chmod('700')])
  expect(settingsForStage({ screenshots: 'locked' }, 'after-seed')).toEqual({ screenshots: 'locked' })
})

describe('the flight setting', () => {
  const READ = 'cmd connectivity airplane-mode'

  it('is put back as it was', async () => {
    const shell = phone({ [READ]: 'disabled\n' })
    await withDeviceSettingsRestored(shell, ['flight'], async () =>
      writeDeviceSettings(shell, parseDeviceSettings('flight=on'))
    )

    expect(shell.mock.calls.map(([command]) => command)).toEqual([READ, `${READ} enable`, `${READ} disable`])
  })

  it('refuses to go on when Android does not say which it is', () => {
    expect(() => readDeviceSettings(phone({ [READ]: 'Unknown command' }), ['flight'])).toThrow(
      "Could not read the device's flight setting"
    )
  })
})

describe('writeDeviceSettings', () => {
  it('sets each one', () => {
    const shell = phone()
    writeDeviceSettings(shell, { night: 'yes', font: '1.3', nav: 'threebutton' })

    expect(shell.mock.calls).toEqual([
      ['cmd uimode night yes'],
      ['settings put system font_scale 1.3'],
      ['cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton'],
    ])
  })
})

describe('withDeviceSettingsRestored', () => {
  const RESTORED = [
    'cmd uimode night no',
    'settings delete system font_scale',
    'cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural',
  ]
  const lastThree = (shell: jest.Mock) => shell.mock.calls.slice(-3).map(([command]) => command)

  it('puts the settings back after the work', async () => {
    const shell = phone()
    const result = await withDeviceSettingsRestored(shell, ['night', 'font', 'nav'], async () => {
      writeDeviceSettings(shell, { night: 'yes' })
      return 0
    })

    expect(result).toBe(0)
    expect(lastThree(shell)).toEqual(RESTORED)
  })

  it('puts them back when the work fails', async () => {
    const shell = phone()
    const work = withDeviceSettingsRestored(shell, ['night', 'font', 'nav'], async () => {
      throw new Error('no seed')
    })

    await expect(work).rejects.toThrow('no seed')
    expect(lastThree(shell)).toEqual(RESTORED)
  })

  it('puts the others back when one fails, and says how to do that one', async () => {
    const shell = phone()
    shell.mockImplementation((command) => {
      if (command === 'settings delete system font_scale') throw new Error('device offline')
      return phone()(command)
    })

    await expect(withDeviceSettingsRestored(shell, ['night', 'font', 'nav'], async () => 0)).rejects.toThrow(
      "Could not put the emulator's settings back. Do it with:\nadb shell 'settings delete system font_scale'"
    )
    const written = shell.mock.calls.map(([command]) => command)
    expect(written).toEqual(expect.arrayContaining(RESTORED))
  })

  it('tries again when a second Ctrl-C stops the command that puts one back', async () => {
    const shell = phone()
    let isStopped = false
    shell.mockImplementation((command) => {
      if (command === RESTORED[1] && !isStopped) {
        isStopped = true
        throw new Error('SIGINT')
      }
      return phone()(command)
    })

    await withDeviceSettingsRestored(shell, ['night', 'font', 'nav'], async () => 0)

    expect(shell.mock.calls.slice(-4).map(([command]) => command)).toEqual([
      RESTORED[0],
      RESTORED[1],
      RESTORED[1],
      RESTORED[2],
    ])
  })

  it('changes nothing when a setting cannot be read', async () => {
    const shell = phone({ 'cmd uimode night': 'Error' })
    const work = jest.fn()

    await expect(withDeviceSettingsRestored(shell, ['night'], work)).rejects.toThrow('Could not read')
    expect(work).not.toHaveBeenCalled()
    expect(shell.mock.calls).toEqual([['cmd uimode night']])
  })
})

describe('the camera setting', () => {
  const READ = 'pm list packages -d com.android.camera2; pm list packages -e com.android.camera2'

  it('turns the emulator’s camera app off, and always puts it back on', () => {
    const shell = phone({ [READ]: 'package:com.android.camera2\n' })

    expect(readDeviceSettings(shell, ['camera'])).toEqual({ camera: 'on' })
    writeDeviceSettings(shell, { camera: 'off' })
    writeDeviceSettings(shell, { camera: 'on' })
    expect(shell.mock.calls.slice(1)).toEqual([
      ['pm disable-user --user 0 com.android.camera2'],
      ['pm enable com.android.camera2'],
    ])
  })

  it('refuses a phone that has no such app', () => {
    expect(() => readDeviceSettings(phone(), ['camera'])).toThrow("Could not read the device's camera setting")
  })
})

describe('the windows setting', () => {
  const READ = 'settings get global always_finish_activities'
  const ANDROID_15 = '[ "$(getprop ro.build.version.sdk)" = 35 ]'

  it.each([
    ['null\n', 'kept'],
    ['0\n', 'kept'],
    ['1\n', 'dropped'],
  ])('knows whether Android keeps windows: %j', (answer, windows) => {
    expect(readDeviceSettings(phone({ [READ]: answer }), ['windows'])).toEqual({ windows })
  })

  it('makes the call in the Android it was tried on only, and fails when the setting did not change', () => {
    const shell = phone()

    writeDeviceSettings(shell, { windows: 'dropped' })
    writeDeviceSettings(shell, { windows: 'kept' })
    expect(shell.mock.calls).toEqual([
      [`${ANDROID_15} && service call activity 43 i32 1 && [ "$(${READ})" = 1 ]`],
      [`${ANDROID_15} && service call activity 43 i32 0 && [ "$(${READ})" = 0 ]`],
    ])
  })
})

it('ends the app behind another one, with nothing to put back', () => {
  const shell = phone()

  const before = readDeviceSettings(shell, ['app'])
  writeDeviceSettings(shell, parseDeviceSettings('app=ended'))
  writeDeviceSettings(shell, before)
  expect(shell.mock.calls).toEqual([['echo running'], ['am kill com.rosewallet.app'], ['true']])
  expect(() => parseDeviceSettings('app=running')).toThrow('Unknown device setting')
})

describe('the notify setting', () => {
  const READ = "dumpsys package com.rosewallet.app | grep -m1 'android.permission.POST_NOTIFICATIONS: granted='"

  it.each([
    ['android.permission.POST_NOTIFICATIONS: granted=true, flags=[ USER_SET|USER_SENSITIVE_WHEN_GRANTED]', 'allowed'],
    ['android.permission.POST_NOTIFICATIONS: granted=false, flags=[ USER_SENSITIVE_WHEN_GRANTED]', 'ask'],
    ['android.permission.POST_NOTIFICATIONS: granted=false, flags=[ USER_SET|USER_FIXED]', 'blocked'],
  ])('knows whether Rose may notify: %s', (answer, notify) => {
    expect(readDeviceSettings(phone({ [READ]: answer }), ['notify'])).toEqual({ notify })
  })

  it('stops when the build has no notification permission, as one made before #292', () => {
    expect(() => readDeviceSettings(phone(), ['notify'])).toThrow("Could not read the device's notify setting")
  })

  it('grants it, makes Android ask again, and blocks it', () => {
    const shell = phone()
    writeDeviceSettings(shell, { notify: 'allowed' })
    writeDeviceSettings(shell, { notify: 'ask' })
    writeDeviceSettings(shell, { notify: 'blocked' })

    expect(shell.mock.calls).toEqual([
      ['pm grant com.rosewallet.app android.permission.POST_NOTIFICATIONS'],
      [
        'pm revoke com.rosewallet.app android.permission.POST_NOTIFICATIONS; pm clear-permission-flags com.rosewallet.app android.permission.POST_NOTIFICATIONS user-set user-fixed && run-as com.rosewallet.app rm -f shared_prefs/rose-reminders.xml',
      ],
      [
        'pm revoke com.rosewallet.app android.permission.POST_NOTIFICATIONS; pm set-permission-flags com.rosewallet.app android.permission.POST_NOTIFICATIONS user-set user-fixed',
      ],
    ])
  })

  it('is made before the seed is loaded: taking the permission away ends the app', () => {
    expect(settingsForStage({ notify: 'ask' }, 'before-seed')).toEqual({ notify: 'ask' })
  })
})

describe('the clock setting', () => {
  it('sets 24 hours, and puts back the language’s own', () => {
    const shell = phone({ 'settings get system time_12_24': 'null\n' })
    const before = readDeviceSettings(shell, ['clock'])
    writeDeviceSettings(shell, { clock: '24' })
    writeDeviceSettings(shell, before)

    expect(before).toEqual({ clock: 'null' })
    expect(shell.mock.calls.slice(1)).toEqual([
      ['settings put system time_12_24 24'],
      ['settings delete system time_12_24'],
    ])
  })
})
