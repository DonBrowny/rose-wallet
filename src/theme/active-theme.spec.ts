import { storage } from '@/utils/mmkv/storage'
import { UnistylesRuntime } from 'react-native-unistyles'
import { applyChosenTheme, showTheme } from './active-theme'
import { saveTheme } from './saved-theme'

const calls: unknown[][] = []

beforeEach(() => {
  storage.clearAll()
  calls.length = 0
  jest.spyOn(UnistylesRuntime, 'setAdaptiveThemes').mockImplementation((on) => void calls.push(['adaptive', on]))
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

  it('follows the phone when none is chosen, and saves nothing', () => {
    applyChosenTheme()

    expect(calls).toEqual([['adaptive', true]])
    expect(storage.getAllKeys()).toEqual([])
  })
})
