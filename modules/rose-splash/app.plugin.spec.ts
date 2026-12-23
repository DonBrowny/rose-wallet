import type { ExpoConfig } from 'expo/config'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import withRoseSplash from './app.plugin'

const PROPS = {
  initial: 'light',
  themes: {
    light: { backgroundColor: '#ffffff', logo: 'light' as const },
    dark: { backgroundColor: '#000011', logo: 'dark' as const },
    extraDark: { backgroundColor: '#000000', logo: 'dark' as const },
  },
}

// As expo-splash-screen writes it.
const STYLES = `<resources>
  <style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar"/>
  <style name="Theme.App.SplashScreen" parent="Theme.SplashScreen">
    <item name="windowSplashScreenBackground">@color/splashscreen_background</item>
    <item name="windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo</item>
    <item name="postSplashScreenTheme">@style/AppTheme</item>
  </style>
</resources>`

let android: string
let res: string

function write(file: string, content: string) {
  fs.mkdirSync(path.dirname(path.join(res, file)), { recursive: true })
  fs.writeFileSync(path.join(res, file), content)
}
const read = (file: string) => fs.readFileSync(path.join(res, file), 'utf8')

async function prebuild() {
  const config = withRoseSplash({ name: 'test', slug: 'test' } as ExpoConfig, PROPS) as ExpoConfig & {
    mods: { android: { finalized: (config: unknown) => Promise<unknown> } }
  }
  await config.mods.android.finalized({ ...config, modRequest: { platformProjectRoot: android }, modResults: {} })
}

beforeEach(() => {
  android = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-splash-'))
  res = path.join(android, 'app/src/main/res')
  write('values/styles.xml', STYLES)
  write('drawable-hdpi/splashscreen_logo.png', 'light logo')
  write('drawable-night-hdpi/splashscreen_logo.png', 'dark logo')
  write('drawable/other.xml', '<shape/>')
})

afterEach(() => fs.rmSync(android, { recursive: true, force: true }))

describe('withRoseSplash', () => {
  it('makes a style for each theme, for Android 12 and later', async () => {
    await prebuild()

    const styles = read('values-v31/rose_splash.xml').replace(/\s+/g, ' ')
    const themed = (name: string, background: string, logo: string) =>
      `<style name="Theme.App.SplashScreen.${name}" parent="Theme.App.SplashScreen"> ` +
      `<item name="windowSplashScreenBackground">${background}</item> ` +
      `<item name="windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo_${logo}</item> </style>`
    expect(styles).toContain(themed('light', '#ffffff', 'light'))
    expect(styles).toContain(themed('dark', '#000011', 'dark'))
    expect(styles).toContain(themed('extraDark', '#000000', 'dark'))
  })

  it('starts a new install in the initial theme, not by the phone', async () => {
    await prebuild()

    expect(read('values-v31/rose_splash.xml').replace(/\s+/g, ' ')).toContain(
      '<style name="Theme.App.SplashScreen" parent="Theme.SplashScreen"> ' +
        '<item name="postSplashScreenTheme">@style/AppTheme</item> ' +
        '<item name="windowSplashScreenBackground">#ffffff</item> ' +
        '<item name="windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo_light</item> </style>'
    )
    expect(read('values/styles.xml')).toBe(STYLES)
  })

  it('gives both logos a name that does not depend on the phone’s mode', async () => {
    await prebuild()

    expect(read('drawable-hdpi/splashscreen_logo_light.png')).toBe('light logo')
    expect(read('drawable-hdpi/splashscreen_logo_dark.png')).toBe('dark logo')
  })

  it('can run again over its own output', async () => {
    await prebuild()
    const first = read('values-v31/rose_splash.xml')
    await prebuild()

    expect(read('values-v31/rose_splash.xml')).toBe(first)
  })

  it('stops the build when expo-splash-screen no longer makes the style', async () => {
    write('values/styles.xml', '<resources/>')

    await expect(prebuild()).rejects.toThrow('Theme.App.SplashScreen')
  })
})
