import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { saveTheme, savedTheme } from './saved-theme'
import { themeNames } from './themes'

beforeEach(() => storage.clearAll())

describe('savedTheme', () => {
  it('is Light until a theme is chosen', () => {
    expect(savedTheme()).toBe('light')
  })

  it.each(themeNames)('gives back %s once it is saved', (name) => {
    saveTheme(name)

    expect(savedTheme()).toBe(name)
  })

  it.each(['', 'Dark', 'sepia', 'toString'])('is Light when the saved name is not a theme: "%s"', (name) => {
    storage.set(MMKV_KEYS.APP.THEME, name)

    expect(savedTheme()).toBe('light')
  })

  it('is Light when the saved value is not a name', () => {
    storage.set(MMKV_KEYS.APP.THEME, 1)

    expect(savedTheme()).toBe('light')
  })
})

// The registration itself: the app must not draw a frame in another theme first.
describe('the theme the app starts in', () => {
  it('is the saved one, and does not follow the phone', () => {
    let settings: { initialTheme: () => string; adaptiveThemes?: boolean } | undefined
    // A start of the app: the modules load again, and the phone's storage is already there.
    jest.isolateModules(() => {
      jest.requireActual<typeof import('./saved-theme')>('./saved-theme').saveTheme('extraDark')
      const { StyleSheet } = jest.requireMock('react-native-unistyles')
      const configure = jest.spyOn(StyleSheet, 'configure').mockImplementation(() => {})
      jest.requireActual('@/unistyles')
      settings = (configure.mock.calls[0][0] as { settings: typeof settings }).settings
    })

    expect(settings?.initialTheme()).toBe('extraDark')
    expect(settings).not.toHaveProperty('adaptiveThemes')
  })
})
