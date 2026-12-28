import { writtenLine, writtenReading } from '@/test-utils/written-reading'
import { cropAround, markOf } from './mark-places'
import { wholeLine, wordsFrom } from './receipt-text'

const image = writtenReading([], 2000)

describe('markOf', () => {
  it('leaves about a letter around the words, for a first letter outside its box', () => {
    const line = writtenLine({ text: 'Asha', y: 500, x: 300, height: 40 })
    const mark = markOf(wholeLine(line), image)
    expect(mark).toMatchObject({ x: 280, y: 496, height: 48 })
    expect(mark.x + mark.width).toBe(300 + line.box.width + 20)
  })

  it('goes no more than half the way to the word before it', () => {
    const line = writtenLine({ text: 'To Asha', y: 500, x: 300, height: 40 })
    const [to, asha] = line.words
    const end = to.box.x + to.box.width
    expect(markOf(wordsFrom(line, 3), image).x).toBe(Math.floor((end + asha.box.x) / 2))
  })

  it('stays inside the image', () => {
    const line = writtenLine({ text: 'Asha', y: 0, x: 2, height: 40 })
    expect(markOf(wholeLine(line), image)).toMatchObject({ x: 0, y: 0 })
  })
})

describe('cropAround', () => {
  it('is as wide as the image, with room above and below', () => {
    const marks = [
      { x: 300, y: 500, width: 200, height: 40 },
      { x: 400, y: 700, width: 100, height: 100 },
    ]
    expect(cropAround(marks, image)).toEqual({ x: 0, y: 456, width: 1080, height: 388 })
  })

  it('ends with the image, and is all of it without a mark', () => {
    expect(cropAround([{ x: 0, y: 10, width: 50, height: 1980 }], image)).toEqual({
      x: 0,
      y: 0,
      width: 1080,
      height: 2000,
    })
    expect(cropAround([], image)).toEqual({ x: 0, y: 0, width: 1080, height: 2000 })
  })
})
