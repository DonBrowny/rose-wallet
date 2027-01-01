import { existsSync, readdirSync, readFileSync } from 'fs'
import config, { blockedPermissions } from './app.config'
import eas from './eas.json'
import { contrastRatio, parseColor } from './src/test-utils/contrast'
import { themes } from './src/theme/themes'

/**
 * What a store build declares, as `aapt2 dump permissions` of its APK says (the pull request of #295 has it): SMS, the
 * notifications of scan reminders, and AndroidX's own permission that keeps its receivers to the app. Any change here
 * changes what Rose promises, in the Play listing and its data-safety form too.
 */
const STORE_BUILD_DECLARES = [
  'android.permission.READ_SMS',
  'android.permission.POST_NOTIFICATIONS',
  'com.rosewallet.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
]

/** The permissions a manifest asks for, also for API 23 and later only; a commented-out one is not asked for. */
function permissionsIn(manifest: string): string[] {
  const live = manifest.replace(/<!--[\s\S]*?-->/g, '')
  return [...live.matchAll(/<uses-permission(?:-sdk-23)?\b[^>]*?\bandroid:name="([^"]+)"/g)].map(([, name]) => name)
}

/**
 * The manifests of source that reach the build: Rose's own modules and every dependency in package.json that has an
 * Android library of its own. A library that comes from Gradle as an AAR (ML Kit, AndroidX) is not in node_modules:
 * only `aapt2 dump permissions` of a built APK sees what it adds, and the list in the pull request of #295 is the check
 * for those (CLAUDE.md, "Release Configuration (EAS)").
 */
function sourceManifests(): string[] {
  const dependencies = Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).dependencies ?? {})
  const paths = [
    ...readdirSync('modules').map((module) => `modules/${module}/android/src/main/AndroidManifest.xml`),
    ...dependencies.map((name) => `node_modules/${name}/android/src/main/AndroidManifest.xml`),
  ]
  return paths.filter((path) => existsSync(path)).map((path) => readFileSync(path, 'utf8'))
}

/** What a build made with the profile keeps of what the manifests and the app config ask for. */
function keptPermissions(profile: string, manifests = sourceManifests()): string[] {
  const asked = [...manifests.flatMap(permissionsIn), ...(loadConfig(profile).android?.permissions ?? [])]
  return [...new Set(asked)].filter((name) => !blockedPermissions(profile).includes(name))
}

/** Nothing for scan reminders beyond notifications: run at startup, keep the phone awake, an exact alarm, a service. */
const NOT_FOR_REMINDERS = /BOOT_COMPLETED|WAKE_LOCK|EXACT_ALARM|FOREGROUND_SERVICE/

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
    'leaves %s, which eas.json submits to the Play Store, SMS, notifications and AndroidX’s own',
    (profile) => {
      const kept = keptPermissions(profile)

      expect([...kept, 'com.rosewallet.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'].sort()).toEqual(
        [...STORE_BUILD_DECLARES].sort()
      )
      for (const name of STORE_BUILD_DECLARES) expect(blockedPermissions(profile)).not.toContain(name)
    }
  )

  // Scan reminders in a store build (#295): notifications only. Nothing that runs at startup, keeps the phone awake or
  // sets an exact alarm (the owner's decision on #296, 1 January 2027).
  it.each(Object.keys(eas.submit))('has no other permission for scan reminders in %s', (profile) => {
    expect(keptPermissions(profile).filter((name) => NOT_FOR_REMINDERS.test(name))).toEqual([])
  })

  it('would see a dependency that starts asking to keep the phone awake', () => {
    const library = `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <!-- <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" /> -->
  <uses-permission
      tools:ignore="ProtectedPermissions" android:name="android.permission.WAKE_LOCK" />
  <uses-permission-sdk-23 android:name="android.permission.FOREGROUND_SERVICE" />
</manifest>`

    const kept = keptPermissions('production', [...sourceManifests(), library])

    expect(kept.filter((name) => NOT_FOR_REMINDERS.test(name))).toEqual([
      'android.permission.WAKE_LOCK',
      'android.permission.FOREGROUND_SERVICE',
    ])
  })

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
  // #293 had a switch here that kept Settings › Scan reminders out of store builds. #295 took it out: they are in every
  // build, and the notification permission with them.
  it.each([undefined, ...Object.keys(eas.build)])('have no switch of the build for %s', (profile) => {
    expect(loadConfig(profile).extra).not.toHaveProperty('scanReminders')
    expect(loadConfig(profile).android?.blockedPermissions).not.toContain('android.permission.POST_NOTIFICATIONS')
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

describe('time picker of Scan reminders', () => {
  const { colors } = pluginProps('./modules/rose-reminders/app.plugin.js')

  it('has the colours of every theme, from its tokens', () => {
    expect(colors).toEqual(
      Object.fromEntries(
        Object.entries(themes).map(([name, { mode, colors: c }]) => [
          name,
          {
            mode,
            ground: c.surface2,
            face: c.surfaceInset,
            accent: c.actionPrimaryBg,
            onAccent: c.actionPrimaryFg,
            text: c.textPrimary,
            muted: c.textMuted,
            subtle: c.textSubtle,
            link: c.brandLink,
          },
        ])
      )
    )
  })

  // The chosen number on the accent's circle, Cancel and OK, and the header's digits, on their grounds.
  it.each(Object.keys(themes))('keeps its text at 4.5:1 or more in %s', (name) => {
    const c = colors[name]
    const ratio = (text: string, ground: string) => contrastRatio(parseColor(text), parseColor(ground))
    expect(ratio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(c.text, c.face)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(c.link, c.ground)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(c.subtle, c.ground)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(c.text, c.ground)).toBeGreaterThanOrEqual(4.5)
    // The keyboard icon, and the labels of typing the time in.
    expect(ratio(c.muted, c.ground)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('SMS module manifest', () => {
  it('asks for no internet permission', () => {
    const manifest = readFileSync('modules/rose-sms-reader/android/src/main/AndroidManifest.xml', 'utf8')
    expect(manifest).toContain('android.permission.READ_SMS')
    expect(manifest).not.toContain('android.permission.INTERNET')
  })
})
