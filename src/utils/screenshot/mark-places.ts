import type { ImageBox, ImageLine, ReadImage } from '@/types/read-image'
import { covering } from './covering'
import type { ReceiptText } from './receipt-text'

/** Of the height of a line: about one letter. The first letter of a word can be outside its box. */
const LETTER = 0.5
const ABOVE_AND_BELOW = 0.1

/** Of the width of the image: the room that the crop leaves above and below the marks. */
const ROOM = 0.04

/** From the corners, in whole pixels and inside the image. */
function boxIn(image: ReadImage, left: number, top: number, right: number, bottom: number): ImageBox {
  const x = Math.min(Math.max(0, Math.floor(left)), image.width - 1)
  const y = Math.min(Math.max(0, Math.floor(top)), image.height - 1)
  return {
    x,
    y,
    width: Math.max(1, Math.min(image.width, Math.ceil(right)) - x),
    height: Math.max(1, Math.min(image.height, Math.ceil(bottom)) - y),
  }
}

/** The words of one line with a letter around them, and no more than half the way to the words beside them. */
function placeIn({ words, box }: ImageLine, { words: marked }: ReceiptText): ImageBox {
  const mine = words.filter((word) => marked.includes(word))
  // Two words that were joined to one text are not the words of the line: then all of it is marked.
  if (mine.length === 0) return box
  const { x, y, width, height } = covering(mine.map((word) => word.box))
  const letter = LETTER * height
  const before = words[words.indexOf(mine[0]) - 1]
  const after = words[words.indexOf(mine[mine.length - 1]) + 1]
  const left = before ? Math.max(0, Math.min(letter, (x - before.box.x - before.box.width) / 2)) : letter
  const right = after ? Math.max(0, Math.min(letter, (after.box.x - x - width) / 2)) : letter
  const above = ABOVE_AND_BELOW * height
  return { x: x - left, y: y - above, width: left + width + right, height: height + 2 * above }
}

/** The box to mark for a text. */
export function markOf(text: ReceiptText, image: ReadImage): ImageBox {
  const { x, y, width, height } = covering(text.lines.map((line) => placeIn(line, text)))
  return boxIn(image, x, y, x + width, y + height)
}

/**
 * The part of the image to show: as wide as the image, so that its text keeps its size from one receipt to the next,
 * and from the highest mark to the lowest with room around them. All of the image when there is no mark.
 */
export function cropAround(marks: readonly ImageBox[], image: ReadImage): ImageBox {
  if (marks.length === 0) return { x: 0, y: 0, width: image.width, height: image.height }
  const { y, height } = covering(marks)
  const room = ROOM * image.width
  return boxIn(image, 0, y - room, image.width, y + height + room)
}
