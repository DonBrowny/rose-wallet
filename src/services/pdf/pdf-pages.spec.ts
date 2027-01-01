import { requireOptionalNativeModule } from 'expo'
import { PixelRatio } from 'react-native'
import { PdfError } from './pdf-error'
import { closePdf, drawPage, isAvailable, openPdf, pageAddress, sharpWidth } from './pdf-pages'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const native = { openPdf: jest.fn(), drawPage: jest.fn(), closePdf: jest.fn() }
const PATH = 'file:///data/user/0/com.rosewallet.app/no_backup/receipt-copies/a.pdf'
const OPENED = { id: 'pdf-1', pages: [{ width: 595, height: 842 }] }
const DRAWN = { width: 240, height: 339, jpeg: Uint8Array.of(0xff, 0xd8, 0xff) }

beforeEach(() => {
  native.openPdf.mockReset().mockResolvedValue(OPENED)
  native.drawPage.mockReset().mockResolvedValue(DRAWN)
  native.closePdf.mockReset().mockResolvedValue(undefined)
  jest.mocked(requireOptionalNativeModule).mockReturnValue(native)
})

/** What expo-modules rejects with: an error with the code of the native exception. */
const nativeError = (code: string) => Object.assign(new Error('from Android'), { code })

it('opens a PDF, draws a page and closes it', async () => {
  expect(await openPdf(PATH)).toEqual(OPENED)
  expect(await drawPage('pdf-1', 0, 240)).toEqual(DRAWN)
  await closePdf('pdf-1')

  expect(requireOptionalNativeModule).toHaveBeenCalledWith('RosePdf')
  expect(native.openPdf).toHaveBeenCalledWith(PATH)
  expect(native.drawPage).toHaveBeenCalledWith('pdf-1', 0, 240)
  expect(native.closePdf).toHaveBeenCalledWith('pdf-1')
})

it.each([
  ['NEEDS_PASSWORD', 'NEEDS_PASSWORD'],
  ['DAMAGED', 'DAMAGED'],
  ['NO_SUCH_PAGE', 'NO_SUCH_PAGE'],
  ['CLOSED', 'CLOSED'],
  ['READ_FAILED', 'READ_FAILED'],
  // An error that Expo makes itself, before the module has the call.
  ['ERR_UNEXPECTED', 'READ_FAILED'],
])('throws a named error for %s', async (code, expected) => {
  native.openPdf.mockRejectedValue(nativeError(code))
  native.drawPage.mockRejectedValue(nativeError(code))

  for (const work of [openPdf(PATH), drawPage('pdf-1', 0, 240)]) {
    const error = await work.catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(PdfError)
    expect(error).toMatchObject({ code: expected, message: 'from Android' })
  }
})

it('says so in a build without the native module, and gives a named error there and no crash', async () => {
  expect(isAvailable()).toBe(true)
  jest.mocked(requireOptionalNativeModule).mockReturnValue(null)

  expect(isAvailable()).toBe(false)
  await expect(openPdf(PATH)).rejects.toMatchObject({ code: 'READ_FAILED' })
  await expect(drawPage('pdf-1', 0, 240)).rejects.toMatchObject({ code: 'READ_FAILED' })
  await expect(closePdf('pdf-1')).rejects.toMatchObject({ code: 'READ_FAILED' })
})

it('draws a page with twice the pixels it is shown with', () => {
  jest.spyOn(PixelRatio, 'getPixelSizeForLayoutSize').mockImplementation((dp) => Math.round(dp * 2.625))
  // The Pixel 9: 411 dp and 1,080 pixels wide.
  expect(sharpWidth(411.43)).toBe(2160)
})

it('gives a picture as an address that an Image shows', () => {
  expect(pageAddress(DRAWN)).toBe('data:image/jpeg;base64,/9j/')
})
