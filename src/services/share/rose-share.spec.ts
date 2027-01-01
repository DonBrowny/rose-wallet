import { requireOptionalNativeModule } from 'expo'
import {
  closeShare,
  getSharedImage,
  isShareInFront,
  isSheetInFront,
  keepSharedImage,
  nextShare,
  onShareEvent,
  openRoseFromShare,
  rememberShareTheme,
  shareSheetShown,
} from './rose-share'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const native = {
  addListener: jest.fn(),
  isShareInFront: jest.fn(),
  isInFront: jest.fn(),
  getShare: jest.fn(),
  sheetShown: jest.fn(),
  keep: jest.fn(),
  letGo: jest.fn(),
  close: jest.fn(),
  next: jest.fn(),
  openApp: jest.fn(),
  setTheme: jest.fn(),
}

beforeEach(() => {
  jest.clearAllMocks()
  for (const call of [native.sheetShown, native.close, native.next, native.openApp, native.setTheme])
    call.mockResolvedValue(undefined)
  jest.mocked(requireOptionalNativeModule).mockReturnValue(native)
})

describe('with the native module', () => {
  it('gives the share, and null when there is none', async () => {
    native.getShare
      .mockResolvedValueOnce({ id: 'a', uri: 'file:///files/a', position: 1, count: 1, shared: 1 })
      .mockResolvedValueOnce(null)

    expect(await getSharedImage()).toEqual({ id: 'a', uri: 'file:///files/a', position: 1, count: 1, shared: 1 })
    expect(await getSharedImage()).toBeNull()
  })

  it('says which image of several it is, and how many the other app gave', async () => {
    native.getShare.mockResolvedValueOnce({ id: 'b', uri: null, position: 2, count: 10, shared: 14 })

    expect(await getSharedImage()).toEqual({ id: 'b', uri: null, position: 2, count: 10, shared: 14 })
  })

  it('takes a share of a build made before several images as one of one', async () => {
    native.getShare.mockResolvedValueOnce({ id: 'a', uri: 'file:///files/a' })

    expect(await getSharedImage()).toEqual({ id: 'a', uri: 'file:///files/a', position: 1, count: 1, shared: 1 })
  })

  it('goes on to the next image of the share, and closes the window in a build that has no next', () => {
    nextShare('a')
    expect(native.next).toHaveBeenCalledWith('a')
    expect(native.close).not.toHaveBeenCalled()

    jest.mocked(requireOptionalNativeModule).mockReturnValue({ ...native, next: undefined })
    nextShare('b')
    expect(native.close).toHaveBeenCalledWith('b')
  })

  it('names the share in what it tells Android, so an answer to an earlier one does nothing', () => {
    shareSheetShown('a')
    closeShare('b')
    openRoseFromShare('c')

    expect(native.sheetShown).toHaveBeenCalledWith('a')
    expect(native.close).toHaveBeenCalledWith('b')
    expect(native.openApp).toHaveBeenCalledWith('c')
  })

  it('keeps an image until the last one that needs it lets go, each once', () => {
    const letSheetGo = keepSharedImage('a')
    const letSaveGo = keepSharedImage('a')
    keepSharedImage('b')()
    expect(native.keep.mock.calls).toEqual([['a'], ['b']])
    expect(native.letGo.mock.calls).toEqual([['b']])

    letSheetGo()
    letSheetGo()
    expect(native.letGo).toHaveBeenCalledTimes(1)
    letSaveGo()
    expect(native.letGo).toHaveBeenLastCalledWith('a')

    // As after the ErrorBoundary: the sheet is there again.
    keepSharedImage('a')
    expect(native.keep).toHaveBeenCalledTimes(3)
  })

  it('asks whether the sheet of this one share is in front', () => {
    native.isInFront.mockImplementation((id) => id === 'b')
    expect([isSheetInFront('a'), isSheetInFront('b')]).toEqual([false, true])
  })

  it('stops listening', () => {
    const remove = jest.fn()
    native.addListener.mockReturnValue({ remove })
    const listener = jest.fn()

    onShareEvent('onBack', listener)()

    expect(native.addListener).toHaveBeenCalledWith('onBack', listener)
    expect(remove).toHaveBeenCalledTimes(1)
  })

  it('keeps the chosen theme for the next scrim, and forgets it with none chosen', () => {
    rememberShareTheme('extraDark')
    rememberShareTheme(undefined)

    expect(native.setTheme.mock.calls).toEqual([['extraDark'], [null]])
  })

  it('goes on when the window has gone', async () => {
    for (const call of [native.sheetShown, native.close, native.next, native.openApp, native.setTheme])
      call.mockRejectedValue(new Error('no window'))
    shareSheetShown('a')
    closeShare('a')
    nextShare('a')
    openRoseFromShare('a')
    rememberShareTheme('dark')

    // An unhandled rejection would fail the run.
    await new Promise(setImmediate)
  })
})

it('does nothing in a build without the native module, and does not crash it', async () => {
  jest.mocked(requireOptionalNativeModule).mockReturnValue(null)

  expect(await getSharedImage()).toBeNull()
  expect(isShareInFront()).toBe(false)
  expect(isSheetInFront('a')).toBe(false)
  expect(() => {
    onShareEvent('onShare', jest.fn())()
    shareSheetShown('a')
    keepSharedImage('c')()
    closeShare('a')
    nextShare('a')
    openRoseFromShare('a')
    rememberShareTheme('dark')
  }).not.toThrow()
})
