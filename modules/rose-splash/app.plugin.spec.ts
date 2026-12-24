import type { ExpoConfig } from 'expo/config'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import withRoseSplash from './app.plugin'

const GROUNDS = { light: '#ffffff', dark: '#000011', extraDark: '#000000' }

let android: string

beforeEach(() => {
  android = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-splash-'))
})

afterEach(() => fs.rmSync(android, { recursive: true, force: true }))

it('makes a style for each theme, for Android 12 and later, and leaves the one without a choice alone', async () => {
  const config = withRoseSplash({ name: 'test', slug: 'test' } as ExpoConfig, { grounds: GROUNDS }) as ExpoConfig & {
    mods: { android: { dangerous: (config: unknown) => Promise<unknown> } }
  }
  await config.mods.android.dangerous({ ...config, modRequest: { platformProjectRoot: android }, modResults: {} })

  const res = path.join(android, 'app/src/main/res')
  const themed = (name: string, ground: string) =>
    `<style name="Theme.App.SplashScreen.${name}" parent="Theme.App.SplashScreen"> ` +
    `<item name="windowSplashScreenBackground">${ground}</item> </style>`
  expect(fs.readFileSync(path.join(res, 'values-v31/rose_splash.xml'), 'utf8').replace(/\s+/g, ' ')).toBe(
    `<resources> ${themed('light', '#ffffff')} ${themed('dark', '#000011')} ${themed('extraDark', '#000000')} </resources>`
  )
  expect(fs.readdirSync(res)).toEqual(['values-v31'])
})
