import { requireOptionalNativeModule } from 'expo'
import { rememberSplashTheme } from './splash-theme'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const setTheme = jest.fn()

beforeEach(() => {
  setTheme.mockReset().mockResolvedValue(undefined)
  jest.mocked(requireOptionalNativeModule).mockReturnValue({ setTheme })
})

describe('rememberSplashTheme', () => {
  it('gives Android the theme for the next start', () => {
    rememberSplashTheme('extraDark')

    expect(requireOptionalNativeModule).toHaveBeenCalledWith('RoseSplash')
    expect(setTheme.mock.calls).toEqual([['extraDark']])
  })

  it('has Android forget it when no theme is chosen, so that the splash follows the phone', () => {
    rememberSplashTheme(undefined)

    expect(setTheme.mock.calls).toEqual([[null]])
  })

  it('goes on when Android does not take it', async () => {
    setTheme.mockRejectedValue(new Error('no activity'))
    rememberSplashTheme('dark')

    // An unhandled rejection would fail the run.
    await new Promise(setImmediate)
  })

  it('does nothing in a build without the native module, and does not crash it', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValue(null)

    expect(() => rememberSplashTheme('dark')).not.toThrow()
    expect(setTheme).not.toHaveBeenCalled()
  })
})
