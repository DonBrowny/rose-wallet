import { isShareInFront, onShareEvent, rememberShareTheme } from '@/services/share/rose-share'
import { mockActiveTheme } from '@/test-utils/active-theme'
import { getByHostType, queryAllByHostType } from '@/test-utils/host-queries'
import { storage } from '@/utils/mmkv/storage'
import { act, render, screen } from '@testing-library/react-native'
import { useTheme } from 'expo-router'
import { StatusBar, Text } from 'react-native'
import { paintSystem } from '../paint-system'
import { saveTheme } from '../saved-theme'
import { rememberSplashTheme } from '../splash-theme'
import { themes } from '../themes'
import { ThemeRoot } from './theme-root'

jest.mock('@/services/share/rose-share', () => ({
  isShareInFront: jest.fn(() => false),
  onShareEvent: jest.fn(() => () => {}),
  rememberShareTheme: jest.fn(),
}))
jest.mock('../paint-system', () => ({ paintSystem: jest.fn() }))
jest.mock('../splash-theme', () => ({ rememberSplashTheme: jest.fn() }))
// Drawn as a host element, which holds its props.
jest.mock('./navigation-bar', () => ({ NavigationBar: 'NavigationBar' }))

afterEach(() => jest.restoreAllMocks())

function StackColors() {
  return <Text testID='stack-colors'>{JSON.stringify(useTheme())}</Text>
}

const stackColors = () => JSON.parse(screen.getByTestId('stack-colors').props.children)
const navigationBarStyle = () => getByHostType('NavigationBar').props.style
const statusBarStyle = () =>
  (StatusBar as unknown as { _currentValues: { barStyle: { value: string } } | null })._currentValues?.barStyle.value

describe('ThemeRoot', () => {
  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
    ['extraDark', 'light'],
  ] as const)('in %s draws %s icons in both bars, and the Stack in the colours of the screens', async (name, icons) => {
    mockActiveTheme(name)
    await render(
      <ThemeRoot>
        <StackColors />
      </ThemeRoot>
    )
    await act(async () => new Promise(setImmediate))

    const { colors, mode } = themes[name]
    expect(screen.getByTestId(`app-theme:${name}`)).toBeTruthy()
    expect(navigationBarStyle()).toBe(icons)
    expect(statusBarStyle()).toBe(`${icons}-content`)
    expect(stackColors()).toMatchObject({
      dark: mode === 'dark',
      colors: { background: colors.bgScreen, card: colors.bgScreen, text: colors.textPrimary },
    })
    expect(paintSystem).toHaveBeenLastCalledWith(themes[name], { followsPhone: false })
  })

  it('paints the system again when the theme changes, without drawing the screens anew', async () => {
    const theme = mockActiveTheme('light')
    const draws = jest.fn()
    function Screen() {
      draws()
      return null
    }
    await render(
      <ThemeRoot>
        <Screen />
      </ThemeRoot>
    )

    await theme.change('extraDark')

    expect(screen.getByTestId('app-theme:extraDark')).toBeTruthy()
    expect(paintSystem).toHaveBeenLastCalledWith(themes.extraDark, { followsPhone: false })
    expect(navigationBarStyle()).toBe('light')
    expect(draws).toHaveBeenCalledTimes(1)
  })

  it('follows the phone when it switches', async () => {
    const theme = mockActiveTheme('light', { followsPhone: true })
    await render(<ThemeRoot>{null}</ThemeRoot>)
    expect(paintSystem).toHaveBeenLastCalledWith(themes.light, { followsPhone: true })

    await theme.change('dark')
    expect(paintSystem).toHaveBeenLastCalledWith(themes.dark, { followsPhone: true })
    expect(navigationBarStyle()).toBe('light')
  })

  // The theme stays the same then: only this fixes it, so that it stays when the phone switches.
  it('fixes the theme when the one in use is chosen', async () => {
    storage.clearAll()
    const theme = mockActiveTheme('dark', { followsPhone: true })
    await render(<ThemeRoot>{null}</ThemeRoot>)
    saveTheme('dark')
    await theme.change('dark', { followsPhone: false })

    expect(paintSystem).toHaveBeenLastCalledWith(themes.dark, { followsPhone: false })
    expect(rememberSplashTheme).toHaveBeenLastCalledWith('dark')
  })

  describe('the splash screen of the next start', () => {
    beforeEach(() => {
      jest.mocked(rememberSplashTheme).mockClear()
      storage.clearAll()
    })

    it.each(['light', 'dark'] as const)('is left to Android while the app follows the phone: %s', async (name) => {
      mockActiveTheme(name, { followsPhone: true })
      await render(<ThemeRoot>{null}</ThemeRoot>)

      expect(jest.mocked(rememberSplashTheme).mock.calls).toEqual([[undefined]])
    })

    it('is in the saved theme from the start on, and in the new one after a change', async () => {
      saveTheme('dark')
      const theme = mockActiveTheme('dark')
      await render(<ThemeRoot>{null}</ThemeRoot>)
      saveTheme('extraDark')
      await theme.change('extraDark')

      expect(jest.mocked(rememberSplashTheme).mock.calls).toEqual([['dark'], ['extraDark']])
    })

    it('does not follow a theme that is only shown, as in the gallery', async () => {
      const theme = mockActiveTheme('light')
      await render(<ThemeRoot>{null}</ThemeRoot>)
      await theme.change('dark')

      expect(rememberSplashTheme).not.toHaveBeenCalledWith('dark')
    })
  })

  it('tells the share sheet’s window the chosen theme, for its scrim', async () => {
    jest.mocked(rememberShareTheme).mockClear()
    storage.clearAll()
    const theme = mockActiveTheme('light', { followsPhone: true })
    await render(<ThemeRoot>{null}</ThemeRoot>)
    saveTheme('extraDark')
    await theme.change('extraDark', { followsPhone: false })

    expect(jest.mocked(rememberShareTheme).mock.calls).toEqual([[undefined], ['extraDark']])
  })

  // Everything it paints goes to the window in front: the share sheet's would lose the other app behind it.
  it('paints nothing while the share sheet is in front, and all of it once Rose is back', async () => {
    let switchWindow = () => {}
    jest.mocked(onShareEvent).mockImplementation((_, listener) => {
      switchWindow = listener
      return () => {}
    })
    const theme = mockActiveTheme('light')
    await render(<ThemeRoot>{null}</ThemeRoot>)
    jest.mocked(isShareInFront).mockReturnValue(true)
    await act(async () => switchWindow())
    jest.mocked(paintSystem).mockClear()

    await theme.change('dark')
    expect(paintSystem).not.toHaveBeenCalled()
    expect(queryAllByHostType('NavigationBar')).toHaveLength(0)

    jest.mocked(isShareInFront).mockReturnValue(false)
    await act(async () => switchWindow())
    expect(paintSystem).toHaveBeenLastCalledWith(themes.dark, { followsPhone: false })
    expect(navigationBarStyle()).toBe('light')
    expect(statusBarStyle()).toBe('light-content')
  })
})
