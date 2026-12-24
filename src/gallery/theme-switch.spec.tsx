import { showTheme } from '@/theme/active-theme'
import { UnistylesRuntime } from 'react-native-unistyles'
import { setGalleryTheme } from './theme-switch'

jest.mock('@/theme/active-theme', () => ({ showTheme: jest.fn() }))

/** The app draws in Light, because the phone is in light mode or because Light was chosen. */
function inLight({ followsPhone }: { followsPhone: boolean }) {
  // Not jest.replaceProperty: the mock has no themeName to replace. Each spec file has a mock of its own.
  Object.assign(UnistylesRuntime, { themeName: 'light', hasAdaptiveThemes: followsPhone })
}

beforeEach(() => jest.clearAllMocks())

describe('setGalleryTheme', () => {
  // Otherwise the phone's dark mode, coming on by itself in the evening, would change the theme under a story.
  it('shows the theme the app is in already, when that follows the phone', () => {
    inLight({ followsPhone: true })
    setGalleryTheme('light')

    expect(showTheme).toHaveBeenCalledWith('light')
  })

  it('does nothing when that theme is there to stay', () => {
    inLight({ followsPhone: false })
    setGalleryTheme('light')

    expect(showTheme).not.toHaveBeenCalled()
  })

  it.each([true, false])('shows another theme (follows the phone: %s)', (followsPhone) => {
    inLight({ followsPhone })
    setGalleryTheme('dark')

    expect(showTheme).toHaveBeenCalledWith('dark')
  })
})
