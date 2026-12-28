// The page Chrome takes a picture of, and the bytes that no picture gives. No file or browser access here.
import type { Receipt, ReceiptText } from './receipts'

/** Each font as a data: URL, so that the page needs no other file. */
export interface Fonts {
  regular: string
  medium: string
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function textHtml({ text, x, y, size, color = '#fff', weight = 400, centred, smallSign }: ReceiptText): string {
  const place = `left:${x}px;top:${y}px;transform:translate(${centred ? '-50%' : '0'},-50%)`
  const inner = smallSign
    ? `<span style="font-size:${size * 0.67}px;vertical-align:${size * 0.13}px">₹</span>${escape(text.slice(1))}`
    : escape(text)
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
