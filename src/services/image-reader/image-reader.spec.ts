import { requireOptionalNativeModule } from 'expo'
import { ImageReadError } from './image-read-error'
import { isAvailable, readText, shrinkImage } from './image-reader'

jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: jest.fn() }))

const native = { readText: jest.fn(), shrinkImage: jest.fn() }
const PATH = '/data/user/0/com.rosewallet.app/files/shared.png'

beforeEach(() => {
  native.readText.mockReset().mockResolvedValue({ width: 1080, height: 2400, lines: [] })
  native.shrinkImage.mockReset().mockResolvedValue({ path: '/copy.jpg', width: 540, height: 1200 })
  jest.mocked(requireOptionalNativeModule).mockReturnValue(native)
})

/** What expo-modules rejects with: an error with the code of the native exception. */
const nativeError = (code: string) => Object.assign(new Error('from Android'), { code })

describe('readText', () => {
  it('gives the size of the image and its lines from top to bottom', async () => {
    const box = (y: number) => ({ x: 10, y, width: 100, height: 40 })
    const line = (text: string, y: number) => ({ text, box: box(y), words: [{ text, box: box(y) }] })
    native.readText.mockResolvedValue({ width: 1080, height: 2400, lines: [line('Completed', 900), line('Paid', 100)] })

    expect(await readText(PATH)).toEqual({
      width: 1080,
      height: 2400,
      lines: [line('Paid', 100), line('Completed', 900)],
    })
    expect(requireOptionalNativeModule).toHaveBeenCalledWith('RoseTextReader')
    expect(native.readText).toHaveBeenCalledWith(PATH)
  })

  it('widens the box of a line to cover its words', async () => {
    const words = [
      { text: 'To', box: { x: 95, y: 104, width: 40, height: 30 } },
      { text: 'Blue', box: { x: 150, y: 98, width: 80, height: 45 } },
    ]
    const box = { x: 100, y: 100, width: 120, height: 40 }
    native.readText.mockResolvedValue({ width: 1080, height: 2400, lines: [{ text: 'To Blue', box, words }] })

    expect((await readText(PATH)).lines[0]).toEqual({
      text: 'To Blue',
      box: { x: 95, y: 98, width: 135, height: 45 },
      words,
    })
  })

  it('takes an image without text as a good read', async () => {
    expect(await readText(PATH)).toEqual({ width: 1080, height: 2400, lines: [] })
  })

  it.each([
    ['NOT_AN_IMAGE', 'NOT_AN_IMAGE'],
    ['READ_FAILED', 'READ_FAILED'],
    // An error that Expo makes itself, before the module has the call.
    ['ERR_UNEXPECTED', 'READ_FAILED'],
  ])('throws a named error for %s', async (code, expected) => {
    native.readText.mockRejectedValue(nativeError(code))

    const error = await readText(PATH).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(ImageReadError)
    expect(error).toMatchObject({ code: expected, message: 'from Android' })
  })
})

describe('shrinkImage', () => {
  it('gives the copy', async () => {
    expect(await shrinkImage(PATH, 540)).toEqual({ path: '/copy.jpg', width: 540, height: 1200 })
    expect(native.shrinkImage).toHaveBeenCalledWith(PATH, 540)
  })

  it('throws the same errors as a read', async () => {
    native.shrinkImage.mockRejectedValue(nativeError('NOT_AN_IMAGE'))
    await expect(shrinkImage(PATH, 540)).rejects.toMatchObject({ name: 'ImageReadError', code: 'NOT_AN_IMAGE' })
  })
})

describe('a build without the native module', () => {
  it('says so, and a read there is a named error and no crash', async () => {
    expect(isAvailable()).toBe(true)
    jest.mocked(requireOptionalNativeModule).mockReturnValue(null)

    expect(isAvailable()).toBe(false)
    await expect(readText(PATH)).rejects.toMatchObject({ code: 'READ_FAILED' })
    await expect(shrinkImage(PATH, 540)).rejects.toMatchObject({ code: 'READ_FAILED' })
  })
})
