import { storage } from '@/utils/mmkv/storage'
import { Appearance } from 'react-native'
import { UnistylesRuntime } from 'react-native-unistyles'
import { applyChosenTheme, showTheme } from './active-theme'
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
