import { existsSync, readFileSync } from 'fs'
import config, { blockedPermissions } from './app.config'
import eas from './eas.json'
import { themes } from './src/theme/themes'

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

describe('splash screen', () => {
  function pluginProps(name: string) {
    const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name)
    if (!plugin) throw new Error(`No plugin ${name}`)
    return plugin[1]
  }
  const expoSplash = pluginProps('expo-splash-screen')
  const roseSplash = pluginProps('./modules/rose-splash/app.plugin.js')

  it('has a ground for every theme, in the colour of its screens, and the logo for its side', () => {
    expect(roseSplash.themes).toEqual(
      Object.fromEntries(
        Object.entries(themes).map(([name, { colors, mode }]) => [
          name,
          { backgroundColor: colors.bgScreen, logo: mode },
        ])
      )
    )
    expect(roseSplash.initial).toBe('light')
  })

  it('is in Light and Dark below Android 12', () => {
    expect(expoSplash.backgroundColor).toBe(themes.light.colors.bgScreen)
    expect(expoSplash.dark.backgroundColor).toBe(themes.dark.colors.bgScreen)
  })

  it('has its images', () => {
    expect(existsSync(expoSplash.image)).toBe(true)
    expect(existsSync(expoSplash.dark.image)).toBe(true)
    expect(expoSplash.dark.image).not.toBe(expoSplash.image)
  })
})

describe('SMS module manifest', () => {
  it('asks for no internet permission', () => {
    const manifest = readFileSync('modules/rose-sms-reader/android/src/main/AndroidManifest.xml', 'utf8')
    expect(manifest).toContain('android.permission.READ_SMS')
    expect(manifest).not.toContain('android.permission.INTERNET')
  })
})
