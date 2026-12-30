import { ImageReadError } from '@/services/image-reader/image-read-error'
import { readText, shrinkImage } from '@/services/image-reader/image-reader'
import { copiesLeft, leaveCopy, readImageFile, readImageOfRun, readingMark, withOwnCopy } from './read-image-file'

jest.mock('@/services/image-reader/image-reader')

const mockFiles = new Map<string, string>()
// Joins as the library does: a part is text, or a file or folder.
const mockUri = (parts: (string | { uri: string })[]) =>
  parts.map((part) => (typeof part === 'string' ? part : part.uri).replace(/\/$/, '')).join('/')
jest.mock('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///app/files/' } },
  Directory: class {
    uri: string
    constructor(...parts: string[]) {
      this.uri = mockUri(parts)
    }
    create() {}
    list() {
      return [...mockFiles.keys()].filter((uri) => uri.startsWith(`${this.uri}/`))
    }
    get exists() {
      return this.list().length > 0
    }
  },
  File: class {
    uri: string
    constructor(...parts: string[]) {
      this.uri = mockUri(parts)
    }
    create() {}
    async bytes() {
      return mockFiles.get(this.uri)
    }
    async write(text: string) {
      // As on the device: nothing is there before the promise is done.
      await new Promise(setImmediate)
      mockFiles.set(this.uri, text)
    }
    delete() {
      mockFiles.delete(this.uri)
    }
  },
}))

const COPY = '/app/no_backup/image-copies/copy.jpg'
const box = { x: 1, y: 2, width: 3, height: 4 }
const image = {
  width: 1080,
  height: 2400,
  lines: [{ text: 'Paid', box, words: [{ text: 'Paid', box, characters: [{ text: 'P', box }] }] }],
}

beforeEach(() => {
  mockFiles.clear()
  jest.mocked(readText).mockResolvedValue(image)
  jest.mocked(shrinkImage).mockImplementation(async (_, { maxWidth: width = 0 }) => {
    mockFiles.set(`file://${COPY}`, 'jpeg')
    return { path: COPY, width, height: 1200 }
  })
})

describe('readImageFile', () => {
  it('reads the image and a smaller copy, and leaves no copy behind', async () => {
    expect(await readImageFile('file:///a.png')).toEqual({
      ms: expect.any(Number),
      image,
      copy: { width: 540, height: 1200, lines: 1 },
    })
    expect(readText).toHaveBeenCalledWith('file:///a.png')
    expect(readText).toHaveBeenCalledWith(COPY)
    expect(mockFiles.size).toBe(0)
  })

  it('gives a named error as a result, and throws any other', async () => {
    jest.mocked(readText).mockRejectedValueOnce(new ImageReadError('NOT_AN_IMAGE', 'no image'))
    expect(await readImageFile('file:///a.png')).toEqual({
      ms: expect.any(Number),
      error: { code: 'NOT_AN_IMAGE', message: 'no image' },
    })

    jest.mocked(readText).mockRejectedValueOnce(new TypeError('a bug'))
    await expect(readImageFile('file:///a.png')).rejects.toThrow('a bug')
  })
})

it('counts the copies that nobody took', async () => {
  expect(copiesLeft()).toBe(0)
  await leaveCopy('file:///a.png')
  expect(copiesLeft()).toBe(1)
})

describe('withOwnCopy', () => {
  const COPY_OF_PICKED = 'file:///app/files/read-image/picked.image'
  beforeEach(() => mockFiles.set('content://picked', 'png'))

  it('gives the work a copy in the files of the app, and deletes only that', async () => {
    const read = await withOwnCopy('content://picked', async (uri) => [uri, mockFiles.get(uri)])

    expect(read).toEqual([COPY_OF_PICKED, 'png'])
    expect([...mockFiles.keys()]).toEqual(['content://picked'])
  })

  it('deletes it when the work fails too', async () => {
    const work = withOwnCopy('content://picked', () => Promise.reject(new Error('a bug')))

    await expect(work).rejects.toThrow('a bug')
    expect(mockFiles.has(COPY_OF_PICKED)).toBe(false)
  })
})

describe('readImageOfRun', () => {
  it('writes what was read beside the image', async () => {
    const reading = await readImageOfRun('run-1')

    expect(readText).toHaveBeenCalledWith('file:///app/files/read-image/run-1.image')
    expect(JSON.parse(mockFiles.get('file:///app/files/read-image/run-1.json')!)).toEqual(reading)
  })

  it('refuses a run that is no file name', async () => {
    await expect(readImageOfRun('../../files/SQLite/x')).rejects.toThrow('Not a run')
  })
})

it('marks two reads apart when one pixel or one confidence differs', () => {
  const word = image.lines[0].words[0]
  const lessSure = { ...word, characters: [{ ...word.characters[0], confidence: 0.4 }] }
  const moved = { ...image, lines: [{ ...image.lines[0], box: { ...box, x: 2 } }] }
  expect(readingMark(image)).toBe(readingMark(structuredClone(image)))
  expect(readingMark(image)).not.toBe(readingMark(moved))
  expect(readingMark(image)).not.toBe(readingMark({ ...image, lines: [{ ...image.lines[0], words: [lessSure] }] }))
})
