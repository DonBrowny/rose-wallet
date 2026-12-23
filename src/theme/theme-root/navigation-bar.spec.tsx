import { act, render } from '@testing-library/react-native'
import { requireOptionalNativeModule } from 'expo'
import { NavigationBar } from './navigation-bar'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const setStyle = jest.fn()

beforeEach(() => {
  setStyle.mockReset().mockResolvedValue(undefined)
  jest.mocked(requireOptionalNativeModule).mockReturnValue({ setStyle })
})

describe('NavigationBar', () => {
  it('gives Android the style, and the new one when the theme changes', async () => {
    const { rerender } = await render(<NavigationBar style='light' />)
    await rerender(<NavigationBar style='light' />)
    await rerender(<NavigationBar style='dark' />)

    expect(requireOptionalNativeModule).toHaveBeenCalledWith('ExpoNavigationBar')
    expect(setStyle.mock.calls).toEqual([['light'], ['dark']])
  })

  // Android makes a new activity, with a new window, while the app's process lives on: after a change of the font or
  // display size with the app in the background, for one. The app's root is then mounted again.
  it.each(['light', 'dark'] as const)('gives a new window its style too: %s', async (style) => {
    const { unmount } = await render(<NavigationBar style={style} />)
    await unmount()
    setStyle.mockClear()

    await render(<NavigationBar style={style} />)

    expect(setStyle.mock.calls).toEqual([[style]])
  })

  it('goes on when there is no window', async () => {
    setStyle.mockRejectedValue(new Error('no activity'))
    await render(<NavigationBar style='light' />)

    // An unhandled rejection would fail the run.
    await act(async () => new Promise(setImmediate))
  })

  it('does nothing in a build without the native module, and does not crash it', async () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValue(null)
    await render(<NavigationBar style='light' />)

    expect(setStyle).not.toHaveBeenCalled()
  })
})
