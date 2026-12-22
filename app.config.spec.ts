import { readFileSync } from 'fs'
import config, { blockedPermissions } from './app.config'
import eas from './eas.json'

describe('blockedPermissions', () => {
  it.each(['beta', 'production'])(
    'removes the network, storage, overlay and vibrate permissions from %s',
    (profile) => {
      expect(blockedPermissions(profile)).toEqual([
        'android.permission.INTERNET',
        'android.permission.ACCESS_NETWORK_STATE',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.VIBRATE',
      ])
    }
  )

  it.each(Object.keys(eas.submit))(
    'blocks the internet permission in %s, which eas.json submits to the Play Store',
    (profile) => {
      expect(blockedPermissions(profile)).toContain('android.permission.INTERNET')
    }
  )

  it.each([undefined, 'development', 'preview'])('keeps every permission for %s', (profile) => {
    expect(blockedPermissions(profile)).toEqual([])
  })
})

describe('app config', () => {
  const profile = process.env.EAS_BUILD_PROFILE
  function setProfile(value: string | undefined) {
    if (value === undefined) delete process.env.EAS_BUILD_PROFILE
    else process.env.EAS_BUILD_PROFILE = value
  }
  afterEach(() => setProfile(profile))

  function loadConfig(buildProfile: string | undefined): typeof config {
    setProfile(buildProfile)
    let loaded = config
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      loaded = require('./app.config').default
    })
    return loaded
  }

  it('blocks the internet permission in a beta build', () => {
    expect(loadConfig('beta').android?.blockedPermissions).toContain('android.permission.INTERNET')
  })

  it('keeps the internet permission in a local development build', () => {
    expect(loadConfig(undefined).android?.blockedPermissions).toEqual([])
  })
})

describe('SMS module manifest', () => {
  it('asks for no internet permission', () => {
    const manifest = readFileSync('modules/rose-sms-reader/android/src/main/AndroidManifest.xml', 'utf8')
    expect(manifest).toContain('android.permission.READ_SMS')
    expect(manifest).not.toContain('android.permission.INTERNET')
  })
})
