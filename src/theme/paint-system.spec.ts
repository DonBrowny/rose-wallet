import * as SystemUI from 'expo-system-ui'
import { Appearance } from 'react-native'
import { paintSystem } from './paint-system'
import { themes, type ThemeName } from './themes'

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn().mockResolvedValue(undefined) }))

beforeEach(() => jest.clearAllMocks())

describe('paintSystem', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['extraDark', 'dark'],
  ] as const)('%s: a %s system, and the window in the colour of the screens', (name, scheme) => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})

    paintSystem(themes[name], { followsPhone: false })

    expect(setColorScheme.mock.calls).toEqual([[scheme]])
    expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith(themes[name].colors.bgScreen)
  })

  // Android would then only tell the app the mode it forced itself, and no longer the phone's.
  it.each(['light', 'dark'] as const)('forces no mode on Android while the app follows the phone: %s', (name) => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})

    paintSystem(themes[name], { followsPhone: true })

    expect(setColorScheme.mock.calls).toEqual([['unspecified']])
    expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith(themes[name].colors.bgScreen)
  })

  it('goes on when there is no window to paint', async () => {
    jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})
    jest.mocked(SystemUI.setBackgroundColorAsync).mockRejectedValueOnce(new Error('no activity'))

    paintSystem(themes.dark, { followsPhone: false })

    // An unhandled rejection would fail the run.
    await new Promise(setImmediate)
  })
})

describe('the start of the app', () => {
  /** The modules load again, as at a start, with Unistyles in this state once it is configured. */
  function start(themeName: ThemeName, hasAdaptiveThemes: boolean) {
    const setColorScheme = jest.fn()
    let paint: jest.Mock | undefined
    jest.isolateModules(() => {
      jest.doMock('expo-router/entry', () => ({}))
      const { UnistylesRuntime } = jest.requireMock('react-native-unistyles')
      jest.replaceProperty(UnistylesRuntime, 'hasAdaptiveThemes', hasAdaptiveThemes)
      jest.spyOn(UnistylesRuntime, 'getTheme').mockReturnValue(themes[themeName])
      const appearance = jest.spyOn(jest.requireActual('react-native').Appearance, 'setColorScheme')
      appearance.mockImplementation((scheme) => setColorScheme(scheme as 'light'))
      jest.requireActual('../../index')
      paint = jest.requireMock('expo-system-ui').setBackgroundColorAsync
    })
    jest.restoreAllMocks()
    return { paint, setColorScheme }
  }

  it.each([
    ['the chosen theme', 'extraDark', false, 'dark'],
    ['the theme of a phone in dark mode', 'dark', true, 'unspecified'],
    ['the theme of a phone in light mode', 'light', true, 'unspecified'],
  ] as const)('paints the system in %s before a screen is there', (_, name, followsPhone, scheme) => {
    const { paint, setColorScheme } = start(name, followsPhone)

    expect(paint?.mock.calls).toEqual([[themes[name].colors.bgScreen]])
    expect(setColorScheme.mock.calls).toEqual([[scheme]])
  })
})
