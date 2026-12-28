import type { ReadImage } from '@/types/read-image'
import { readImageUrl, readingJson } from './read-image-cli'

const box = { x: 1, y: 2, width: 3, height: 4 }

describe('readingJson', () => {
  it('is the same data, with each word on a row of its own', () => {
    const image: ReadImage = {
      width: 1080,
      height: 2400,
      lines: [
        { text: 'To "Blue"', box, words: [{ text: 'To', box }, { text: '"Blue"', box }] }, // prettier-ignore
        { text: '•', box, words: [] },
      ],
    }
    const json = readingJson(image)

    expect(JSON.parse(json)).toEqual(image)
    expect(json).toContain('\n        { "text": "To", "box": { "x": 1, "y": 2, "width": 3, "height": 4 } },\n')
  })

  it('has no lines for an image without text', () => {
    expect(JSON.parse(readingJson({ width: 40, height: 40, lines: [] }))).toEqual({ width: 40, height: 40, lines: [] })
  })
})

it('names the run in the link', () => {
  expect(readImageUrl('run-12')).toBe('rosewallet://dev/read-image?run=run-12')
})
