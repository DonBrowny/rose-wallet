import * as SystemUI from 'expo-system-ui'
import { Appearance } from 'react-native'
import { paintSystem } from './paint-system'
import { themes } from './themes'

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn().mockResolvedValue(undefined) }))

beforeEach(() => jest.clearAllMocks())

describe('paintSystem', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['extraDark', 'dark'],
  ] as const)('%s: a %s system, and the window in the colour of the screens', (name, scheme) => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})

    paintSystem(themes[name])

    expect(setColorScheme).toHaveBeenCalledWith(scheme)
    expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith(themes[name].colors.bgScreen)
  })

  it('goes on when there is no window to paint', async () => {
    jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})
    jest.mocked(SystemUI.setBackgroundColorAsync).mockRejectedValueOnce(new Error('no activity'))

    paintSystem(themes.dark)

    // An unhandled rejection would fail the run.
    await new Promise(setImmediate)
  })
})

describe('the start of the app', () => {
  it('paints the system in the saved theme before a screen is there', () => {
    jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {})
    let paint: jest.Mock | undefined
    // The modules load again, as at a start; the phone's storage already holds the choice.
    jest.isolateModules(() => {
      jest.doMock('expo-router/entry', () => ({}))
      jest.requireActual<typeof import('./saved-theme')>('./saved-theme').saveTheme('extraDark')
      jest.requireActual('../../index')
      paint = jest.requireMock('expo-system-ui').setBackgroundColorAsync
    })

    expect(paint).toHaveBeenCalledTimes(1)
    expect(paint).toHaveBeenCalledWith(themes.extraDark.colors.bgScreen)
  })
})
