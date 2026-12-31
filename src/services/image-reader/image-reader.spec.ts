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
    const line = (text: string, y: number) => ({ text, box: box(y), words: [{ text, box: box(y), characters: [] }] })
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
      { text: 'To', box: { x: 95, y: 104, width: 40, height: 30 }, characters: [] },
      { text: 'Blue', box: { x: 150, y: 98, width: 80, height: 45 }, characters: [] },
    ]
    const box = { x: 100, y: 100, width: 120, height: 40 }
    native.readText.mockResolvedValue({ width: 1080, height: 2400, lines: [{ text: 'To Blue', box, words }] })

    expect((await readText(PATH)).lines[0]).toEqual({
      text: 'To Blue',
      box: { x: 95, y: 98, width: 135, height: 45 },
      words,
    })
  })

  it('widens the box of a word, and so of its line, to cover its characters', async () => {
    const characters = [
      { text: '4', box: { x: 98, y: 100, width: 20, height: 40 }, confidence: 0.98 },
      { text: '5', box: { x: 120, y: 100, width: 24, height: 44 }, confidence: 0.97 },
    ]
    const box = { x: 100, y: 100, width: 40, height: 40 }
    const line = { text: '45', box, words: [{ text: '45', box, characters }] }
    native.readText.mockResolvedValue({ width: 1080, height: 2400, lines: [line] })

    const covering = { x: 98, y: 100, width: 46, height: 44 }
    expect((await readText(PATH)).lines[0]).toEqual({
      text: '45',
      box: covering,
      words: [{ text: '45', box: covering, characters }],
    })
  })

  it('leaves a word wider than its characters: a sign that was left out is at its start', async () => {
    const characters = [{ text: '4', box: { x: 160, y: 100, width: 20, height: 40 } }]
    const box = { x: 100, y: 100, width: 80, height: 40 }
    native.readText.mockResolvedValue({
      width: 1080,
      height: 2400,
      lines: [{ text: '4', box, words: [{ text: '4', box, characters }] }],
    })

    expect((await readText(PATH)).lines[0].words[0].box).toEqual(box)
  })

  it('passes on how sure the model is, and leaves it absent where the model does not say', async () => {
    const box = { x: 100, y: 100, width: 40, height: 40 }
    const word = { text: '4', box, confidence: 0.41, characters: [{ text: '4', box, confidence: 0.12 }] }
    const lines = [
      { text: '4', box, confidence: 0.4, words: [word] },
      { text: '4', box: { ...box, y: 200 }, words: [{ text: '4', box: { ...box, y: 200 }, characters: [] }] },
    ]
    native.readText.mockResolvedValue({ width: 1080, height: 2400, lines })

    const read = await readText(PATH)
    expect(read.lines).toEqual(lines)
    expect(read.lines[1]).not.toHaveProperty('confidence')
    expect(read.lines[1].words[0]).not.toHaveProperty('confidence')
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
    expect(await shrinkImage(PATH, { maxWidth: 540 })).toEqual({ path: '/copy.jpg', width: 540, height: 1200 })
    expect(native.shrinkImage).toHaveBeenCalledWith(PATH, 540, null, null)

    await shrinkImage(PATH, { maxPixels: 4_000_000, maxSide: 4096 })
    expect(native.shrinkImage).toHaveBeenLastCalledWith(PATH, null, 4_000_000, 4096)
  })

  it('throws the same errors as a read', async () => {
    native.shrinkImage.mockRejectedValue(nativeError('NOT_AN_IMAGE'))
    await expect(shrinkImage(PATH, { maxWidth: 540 })).rejects.toMatchObject({
      name: 'ImageReadError',
      code: 'NOT_AN_IMAGE',
    })
  })

  it('says when the phone has no room for the copy', async () => {
    native.shrinkImage.mockRejectedValue(nativeError('NO_SPACE'))
    await expect(shrinkImage(PATH, { maxWidth: 540 })).rejects.toMatchObject({ code: 'NO_SPACE' })
  })
})

describe('a build without the native module', () => {
  it('says so, and a read there is a named error and no crash', async () => {
    expect(isAvailable()).toBe(true)
    jest.mocked(requireOptionalNativeModule).mockReturnValue(null)

    expect(isAvailable()).toBe(false)
    await expect(readText(PATH)).rejects.toMatchObject({ code: 'READ_FAILED' })
    await expect(shrinkImage(PATH, { maxWidth: 540 })).rejects.toMatchObject({ code: 'READ_FAILED' })
  })
})
