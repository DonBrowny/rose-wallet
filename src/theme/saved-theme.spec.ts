import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { chosenTheme, forgetTheme, saveTheme } from './saved-theme'
import { themeNames, type ThemeName } from './themes'

beforeEach(() => storage.clearAll())

describe('chosenTheme', () => {
  it('is none until a theme is chosen', () => {
    expect(chosenTheme()).toBeUndefined()
  })

  it.each(themeNames)('gives back %s once it is saved', (name) => {
    saveTheme(name)

    expect(chosenTheme()).toBe(name)
  })

  it('is none again once the choice is taken back', () => {
    saveTheme('dark')
    forgetTheme()

    expect(chosenTheme()).toBeUndefined()
    expect(storage.contains(MMKV_KEYS.APP.THEME)).toBe(false)
  })

  it.each(['', 'Dark', 'sepia', 'toString'])('is none when the saved name is not a theme: "%s"', (name) => {
    storage.set(MMKV_KEYS.APP.THEME, name)

    expect(chosenTheme()).toBeUndefined()
  })

  it('is none when the saved value is not a name', () => {
    storage.set(MMKV_KEYS.APP.THEME, 1)

    expect(chosenTheme()).toBeUndefined()
  })
})

// The registration itself: the app must not draw a frame in another theme first.
describe('the theme the app starts in', () => {
  /** A start of the app: the modules load again, and the phone's storage is already there. */
  function startSettings(saved: ThemeName | 'sepia' | undefined, colorScheme = 'dark') {
    let settings: unknown
    jest.isolateModules(() => {
      if (saved) jest.requireActual('@/utils/mmkv/storage').storage.set(MMKV_KEYS.APP.THEME, saved)
      const { StyleSheet, UnistylesRuntime } = jest.requireMock('react-native-unistyles')
      jest.replaceProperty(UnistylesRuntime, 'colorScheme', colorScheme)
      const configure = jest.spyOn(StyleSheet, 'configure').mockImplementation(() => {})
      jest.requireActual('@/unistyles')
      settings = (configure.mock.calls[0][0] as { settings: unknown }).settings
      configure.mockRestore()
    })
    jest.restoreAllMocks()
    return settings
  }

  // Unistyles takes one or the other.
  it('is the chosen one, and does not follow the phone', () => {
    expect(startSettings('extraDark')).toEqual({ initialTheme: 'extraDark' })
  })

  it.each([undefined, 'sepia'] as const)('follows the phone when none is chosen (%s)', (saved) => {
    expect(startSettings(saved)).toEqual({ adaptiveThemes: true })
  })

  it('is Light on a phone that does not say, where Unistyles would stop the app', () => {
    expect(startSettings(undefined, 'unspecified')).toEqual({ initialTheme: 'light' })
  })

  it('names the two themes as Unistyles knows them', () => {
    expect(themeNames).toEqual(expect.arrayContaining(['light', 'dark']))
  })
})
