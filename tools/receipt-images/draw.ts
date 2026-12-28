// The page Chrome takes a picture of, and the bytes that no picture gives. No file or browser access here.
import { amountShapeOf } from '../../src/utils/screenshot/amount-shape'
import type { Receipt, ReceiptText } from './receipts'

/** Each font as a data: URL, so that the page needs no other file. */
export interface Fonts {
  regular: string
  medium: string
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** How high a digit of 1 px is in the font. */
const DIGIT_HEIGHT = 0.74

/**
 * Google Pay's large amount: a small, raised sign, and each character in a cell as wide as the app draws it, because Rose
 * is sure of an amount only when its width is right (src/utils/screenshot/read-digits.ts). The comma reaches less far
 * down than the font's own.
 */
function googlePayAmount(text: string, size: number): string {
  const { sign, digits, mark } = amountShapeOf('gpay')!
  const cell = (character: string, width: number, style = '') =>
    `<span style="display:inline-block;text-align:center;width:${width * DIGIT_HEIGHT * size}px;${style}">${character}</span>`
  const drawn = (part: number, raised: number) => `font-size:${size * part}px;vertical-align:${size * raised}px`
  return [...text]
    .map((character) => {
      if (character === '₹') return cell(character, sign, drawn(0.67, 0.13))
      const width = digits[Number(character)]
      return width === undefined ? cell(character, mark, drawn(0.76, 0.047)) : cell(character, width)
    })
    .join('')
}

function textHtml({ text, x, y, size, color = '#fff', weight = 400, centred, isGooglePayAmount }: ReceiptText): string {
  const place = `left:${x}px;top:${y}px;transform:translate(${centred ? '-50%' : '0'},-50%)`
  const inner = isGooglePayAmount ? googlePayAmount(text, size) : escape(text)
  return `<div style="${place};font-size:${size}px;font-weight:${weight};color:${color}">${inner}</div>`
}

export function receiptPage({ width, height, ground, shapes, texts }: Receipt, fonts: Fonts): string {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Receipt; font-weight: 400; src: url(${fonts.regular}) }
@font-face { font-family: Receipt; font-weight: 500; src: url(${fonts.medium}) }
html, body { margin: 0; background: ${ground}; overflow: hidden }
div { position: absolute; white-space: pre; line-height: 1; font-family: Receipt }
</style><svg width="${width}" height="${height}" style="position:absolute">${shapes}</svg>${texts.map(textHtml).join('')}`
}

/** A place in an image: x, y, width, height. */
export type Place = [number, number, number, number]

/** A word as it is drawn, and each of its characters: where there is ink, without the room around it. */
export interface DrawnWord {
  text: string
  place: Place
  characters: Place[]
}

/** The words of each text of a receipt, in the receipt's order. */
export type DrawnText = DrawnWord[]

/** The page of a receipt, which then holds the place of each word as its text, in JSON (DrawnText[]). */
export function placesPage(receipt: Receipt, fonts: Fonts): string {
  return `${receiptPage(receipt, fonts)}<script>
const pen = document.createElement('canvas').getContext('2d')
function inkOf(node, at) {
  const range = document.createRange()
  range.setStart(node, at)
  range.setEnd(node, at + 1)
  const { left, top } = range.getBoundingClientRect()
  const { fontWeight, fontSize } = getComputedStyle(node.parentElement)
  pen.font = fontWeight + ' ' + fontSize + ' Receipt'
  const ink = pen.measureText(node.data[at])
  const x = left - ink.actualBoundingBoxLeft
  const y = top + ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent
  return [x, y, ink.actualBoundingBoxRight + ink.actualBoundingBoxLeft, ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent]
}
function around(places) {
  const x = Math.min(...places.map((p) => p[0]))
  const y = Math.min(...places.map((p) => p[1]))
  return [x, y, Math.max(...places.map((p) => p[0] + p[2])) - x, Math.max(...places.map((p) => p[1] + p[3])) - y]
}
const rounded = (place) => place.map(Math.round)
function wordsOf(element) {
  const words = [{ text: '', characters: [] }]
  const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  while (nodes.nextNode()) {
    for (let at = 0; at < nodes.currentNode.data.length; at += 1) {
      const character = nodes.currentNode.data[at]
      if (character === ' ') words.push({ text: '', characters: [] })
      else {
        words.at(-1).text += character
        words.at(-1).characters.push(inkOf(nodes.currentNode, at))
      }
    }
  }
  return words
    .filter(({ text }) => text)
    .map(({ text, characters }) => ({ text, place: rounded(around(characters)), characters: characters.map(rounded) }))
}
document.fonts.ready.then(() => {
  const places = [...document.querySelectorAll('div')].map(wordsOf)
  document.body.textContent = 'PLACES' + JSON.stringify(places) + 'END'
})
</script>`
}

/** A page that turns a PNG a quarter to the left, and holds the JPEG of it as its text. */
export function turnedJpegPage(pngDataUrl: string): string {
  return `<!doctype html><body><script>
const image = new Image()
image.onload = () => {
  const canvas = document.createElement('canvas')
  canvas.width = image.height
  canvas.height = image.width
  const context = canvas.getContext('2d')
  context.translate(0, image.width)
  context.rotate(-Math.PI / 2)
  context.drawImage(image, 0, 0)
  document.body.textContent = canvas.toDataURL('image/jpeg', 0.8)
}
image.src = '${pngDataUrl}'
</script>`
}

/** EXIF with one entry: orientation 6, "turn it a quarter to the right to show it". */
const EXIF_TURN_RIGHT = Buffer.from(
  'ffe1002245786966000049492a00080000000100120103000100000006000000' + '00000000',
  'hex'
)

/** A JPEG as a phone's camera stores a photo it took upright: on its side, with a note to turn it. */
export function withTurnNote(jpeg: Buffer): Buffer {
  if (jpeg.readUInt16BE(0) !== 0xffd8) throw new Error('Not a JPEG.')
  return Buffer.concat([jpeg.subarray(0, 2), EXIF_TURN_RIGHT, jpeg.subarray(2)])
}
