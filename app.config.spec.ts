import { existsSync, readFileSync } from 'fs'
import config, { blockedPermissions } from './app.config'
import eas from './eas.json'
import { themes } from './src/theme/themes'

describe('blockedPermissions', () => {
  it.each(['beta', 'production'])(
    'removes the network, storage, overlay, vibrate and notification permissions from %s',
    (profile) => {
      expect(blockedPermissions(profile)).toEqual([
        'android.permission.INTERNET',
        'android.permission.ACCESS_NETWORK_STATE',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.VIBRATE',
        'android.permission.POST_NOTIFICATIONS',
      ])
    }
  )

  // Scan reminders (modules/rose-reminders) are not in store builds yet: #295 takes this out.
  it.each(Object.keys(eas.submit))(
    'keeps the notification permission out of %s, which eas.json submits to the Play Store',
    (profile) => {
      expect(blockedPermissions(profile)).toContain('android.permission.POST_NOTIFICATIONS')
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

function pluginProps(name: string) {
  const plugin = config.plugins?.find((entry) => Array.isArray(entry) && entry[0] === name)
  if (!plugin) throw new Error(`No plugin ${name}`)
  return plugin[1]
}

describe('app config', () => {
  it('blocks the internet permission in a beta build', () => {
    expect(loadConfig('beta').android?.blockedPermissions).toContain('android.permission.INTERNET')
  })

  it('keeps the internet permission in a local development build', () => {
    expect(loadConfig(undefined).android?.blockedPermissions).toEqual([])
  })
})

describe('scan reminders', () => {
  const isOn = (buildProfile?: string) => loadConfig(buildProfile).extra?.scanReminders

  it.each(Object.keys(eas.submit))('are off in %s, which goes to the Play Store', (buildProfile) => {
    expect(isOn(buildProfile)).toBe(false)
  })

  it.each([undefined, ...Object.keys(eas.build).filter((name) => !(name in eas.submit))])('are on for %s', (name) => {
    expect(isOn(name)).toBe(true)
  })
})

describe('share drawer', () => {
  const plugins = (loaded: typeof config) => (loaded.plugins ?? []).map((entry) => [entry].flat()[0])
  const RoseShare = './modules/rose-share/app.plugin.js'

  // Without the plugin a build has no share activity (modules/rose-share/app.plugin.spec.ts).
  it.each([undefined, ...Object.keys(eas.build)])('has Rose in every build: %s', (profile) => {
    expect(plugins(loadConfig(profile))).toContain(RoseShare)
  })

  it('has the scrim of every theme, as Android writes a colour', () => {
    const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0')
    const argb = (rgba: string) => {
      const [red, green, blue, alpha] = rgba
        .replace(/^rgba\(|\)$/g, '')
        .split(',')
        .map(Number)
      return `#${hex(alpha * 255)}${hex(red)}${hex(green)}${hex(blue)}`
    }
    expect(pluginProps(RoseShare).scrims).toEqual(
      Object.fromEntries(Object.entries(themes).map(([name, { colors }]) => [name, argb(colors.overlayScrim)]))
    )
  })
})

describe('splash screen', () => {
  const expoSplash = pluginProps('expo-splash-screen')
  const roseSplash = pluginProps('./modules/rose-splash/app.plugin.js')

  it('has a ground for every theme, in the colour of its screens', () => {
    expect(roseSplash.grounds).toEqual(
      Object.fromEntries(Object.entries(themes).map(([name, { colors }]) => [name, colors.bgScreen]))
    )
  })

  it('is in Light and Dark by the phone’s mode, until a theme is chosen', () => {
    expect(expoSplash.backgroundColor).toBe(themes.light.colors.bgScreen)
    expect(expoSplash.dark.backgroundColor).toBe(themes.dark.colors.bgScreen)
  })

  it('has its image', () => {
    expect(existsSync(expoSplash.image)).toBe(true)
  })
})

describe('SMS module manifest', () => {
  it('asks for no internet permission', () => {
    const manifest = readFileSync('modules/rose-sms-reader/android/src/main/AndroidManifest.xml', 'utf8')
    expect(manifest).toContain('android.permission.READ_SMS')
    expect(manifest).not.toContain('android.permission.INTERNET')
  })
})
