import {
  parseDeviceSettings,
  readDeviceSettings,
  withDeviceSettingsRestored,
  writeDeviceSettings,
} from './device-settings'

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
    ...answers,
  }
  return jest.fn((command: string) => known[command] ?? '')
}

describe('parseDeviceSettings', () => {
  it('reads each setting', () => {
    expect(parseDeviceSettings('night=yes font=1.3 nav=threebutton sms=ignore')).toEqual({
      night: 'yes',
      font: '1.3',
      nav: 'threebutton',
      sms: 'ignore',
    })
  })

  it.each(['night=maybe', 'font=big', 'font=1.3;reboot', 'nav', 'volume=3', 'sms=off', 'toString=yes'])(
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

  it('refuses a setting it cannot read, which it could not put back', () => {
    expect(() => readDeviceSettings(phone({ 'cmd overlay list android': 'android\n' }), ['nav'])).toThrow(
      "Could not read the device's nav setting: android"
    )
  })
})

describe('the sms setting', () => {
  const GET = 'cmd appops get com.rosewallet.app READ_SMS'

  it.each([
    ['set before', 'READ_SMS: ignore; time=+2m10s ago; rejectTime=+1m3s ago\n', 'ignore'],
    ['used, never set', 'Uid mode: READ_SMS: allow\nREAD_SMS: allow; time=+5s ago\n', 'allow'],
    ['never used', 'No operations.\nDefault mode: allow\n', 'allow'],
    ['with only the mode of its user id', 'Uid mode: READ_SMS: allow\n', 'allow'],
  ])('reads the mode of an app %s', (_, answer, mode) => {
    expect(readDeviceSettings(phone({ [GET]: answer }), ['sms'])).toEqual({ sms: mode })
  })

  it('refuses to go on when the app is not there', () => {
    expect(() =>
      readDeviceSettings(phone({ [GET]: 'Error: No UID for com.rosewallet.app in user 0' }), ['sms'])
    ).toThrow("Could not read the device's sms setting")
  })

  it('is put back when the work fails', async () => {
    const shell = phone({ [GET]: 'No operations.\nDefault mode: allow\n' })
    const work = withDeviceSettingsRestored(shell, ['sms'], async () => {
      writeDeviceSettings(shell, { sms: 'ignore' })
      throw new Error('flow failed')
    })

    await expect(work).rejects.toThrow('flow failed')
    expect(shell.mock.calls.map(([command]) => command)).toEqual([
      GET,
      'cmd appops set com.rosewallet.app READ_SMS ignore',
      'cmd appops set com.rosewallet.app READ_SMS allow',
    ])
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
      "Could not put the emulator's settings back. Do it with:\nadb shell settings delete system font_scale"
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
