import * as SystemUI from 'expo-system-ui'
import { Appearance } from 'react-native'
import { paintSystem } from './paint-system'
import { themes } from './themes'

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn().mockResolvedValue(undefined) }))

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
