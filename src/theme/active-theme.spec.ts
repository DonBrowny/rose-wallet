import { storage } from '@/utils/mmkv/storage'
import { Appearance } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import { applyChosenTheme, showTheme, themeInUse } from './active-theme'
import { saveTheme } from './saved-theme'

const calls: unknown[][] = []

beforeEach(() => {
  storage.clearAll()
  calls.length = 0
  jest.spyOn(UnistylesRuntime, 'setAdaptiveThemes').mockImplementation((on) => void calls.push(['adaptive', on]))
  jest.spyOn(Appearance, 'setColorScheme').mockImplementation((mode) => void calls.push(['mode', mode]))
  jest.spyOn(UnistylesRuntime, 'setTheme').mockImplementation((name) => void calls.push(['theme', name]))
})

afterEach(() => jest.restoreAllMocks())

describe('showTheme', () => {
  // Unistyles throws when it is given a theme while it follows the phone.
  it('stops following the phone before it changes the theme', () => {
    showTheme('extraDark')

    expect(calls).toEqual([
      ['adaptive', false],
      ['theme', 'extraDark'],
    ])
  })
})

describe('applyChosenTheme', () => {
  it('shows the chosen theme', () => {
    saveTheme('dark')
    applyChosenTheme()

    expect(calls).toEqual([
      ['adaptive', false],
      ['theme', 'dark'],
    ])
  })

  // A theme shown before has forced its mode on Android, which Unistyles would read as the phone's.
  it('follows the phone when none is chosen, once Android has its own mode back, and saves nothing', () => {
    applyChosenTheme()

    expect(calls).toEqual([
      ['mode', 'unspecified'],
      ['adaptive', true],
    ])
    expect(storage.getAllKeys()).toEqual([])
  })
})

describe('themeInUse', () => {
  // The mock of Unistyles has no themeName: the phone's runtime names the theme it draws.
  beforeEach(() => Object.assign(UnistylesRuntime, { themeName: undefined }))
  afterEach(() => {
    jest.restoreAllMocks()
    delete (UnistylesRuntime as { themeName?: string }).themeName
  })

  it.each(['light', 'dark', 'extraDark'] as const)('is %s while the app is drawn in it', (name) => {
    jest.replaceProperty(UnistylesRuntime, 'themeName', name)
    expect(themeInUse()).toBe(name)
  })

  // With System, Unistyles draws Light or Dark by the phone's mode, and names that one.
  it('is the phone’s Dark while the app follows a phone in dark mode', () => {
    jest.replaceProperty(UnistylesRuntime, 'hasAdaptiveThemes', true)
    jest.replaceProperty(UnistylesRuntime, 'themeName', 'dark')
    expect(themeInUse()).toBe('dark')
  })

  it('is Light when Unistyles names no theme of the app', () => {
    jest.replaceProperty(UnistylesRuntime, 'themeName', undefined)
    expect(themeInUse()).toBe('light')
    jest.replaceProperty(UnistylesRuntime, 'themeName', 'sepia' as never)
    expect(themeInUse()).toBe('light')
    // A name every object has, not a theme.
    jest.replaceProperty(UnistylesRuntime, 'themeName', 'toString' as never)
    expect(themeInUse()).toBe('light')
  })
})
