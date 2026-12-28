// Makes the images of .maestro/files/screenshots: made-up receipts, and files that are hard to read. Development only.
//
//   pnpm receipt-images
//
// It needs Chrome's headless shell, with its path in CHROME_BIN: `npx @puppeteer/browsers install chrome-headless-shell`
// prints it. Chrome itself makes the picture too, but does not always end after it. After a change to a receipt, read it
// again with `pnpm device:read-image` and replace its reading in tools/read-image/readings.
import { execFileSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { placesPage, receiptPage, turnedJpegPage, withTurnNote, type DrawnText, type Fonts } from './draw'
import { RECEIPTS, type Receipt } from './receipts'

const REPO_ROOT = path.resolve(__dirname, '../..')
const OUT_DIR = path.join(REPO_ROOT, '.maestro/files/screenshots')
/** Where each word is drawn: readings.spec.ts compares the boxes that were read with it. */
const PLACES_DIR = path.join(__dirname, 'drawn')
const FONTS_DIR = path.join(REPO_ROOT, 'node_modules/@expo-google-fonts/inter')
const CHROME = process.env.CHROME_BIN
if (!CHROME) throw new Error('Set CHROME_BIN to the path of chrome-headless-shell (see the top of this file).')

const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-receipts-'))

function chrome(html: string, args: string[]): string {
  const page = path.join(workDir, 'page.html')
  fs.writeFileSync(page, html)
  const profile = `--user-data-dir=${path.join(workDir, 'profile')}`
  const common = ['--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', profile]
  return execFileSync(CHROME!, [...common, ...args, `file://${page}`], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

const dataUrl = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString('base64')}`
const font = (file: string) => dataUrl('font/ttf', fs.readFileSync(path.join(FONTS_DIR, file)))
const fonts: Fonts = {
  regular: font('400Regular/Inter_400Regular.ttf'),
  medium: font('500Medium/Inter_500Medium.ttf'),
}

function write(name: string, bytes: Buffer | string): void {
  fs.writeFileSync(path.join(OUT_DIR, name), bytes)
  console.log(`${name}: ${fs.statSync(path.join(OUT_DIR, name)).size} bytes`)
}

function picture(receipt: Receipt): Buffer {
  const file = path.join(workDir, 'picture.png')
  chrome(receiptPage(receipt, fonts), [`--screenshot=${file}`, `--window-size=${receipt.width},${receipt.height}`])
  const png = fs.readFileSync(file)
  // Chrome gives another size when the screen is too small for it.
  const size = `${png.readUInt32BE(16)} x ${png.readUInt32BE(20)}`
  if (size !== `${receipt.width} x ${receipt.height}`) throw new Error(`${receipt.name} came out ${size}.`)
  return png
}

function writePlaces(receipt: Receipt): void {
  const page = chrome(placesPage(receipt, fonts), [
    '--dump-dom',
    '--virtual-time-budget=5000',
    `--window-size=${receipt.width},${receipt.height}`,
  ])
  const json = /PLACES(.*)END/s.exec(page)?.[1]
  if (!json) throw new Error(`Chrome gave no places for ${receipt.name}.`)
  const texts: DrawnText[] = JSON.parse(json.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
  // A word on each row.
  const rows = texts.map((words) => `  [\n${words.map((word) => `    ${JSON.stringify(word)}`).join(',\n')}\n  ]`)
  fs.writeFileSync(path.join(PLACES_DIR, `${receipt.name}.json`), `[\n${rows.join(',\n')}\n]\n`)
}

try {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.mkdirSync(PLACES_DIR, { recursive: true })
  RECEIPTS.forEach(writePlaces)
  const pictures = Object.fromEntries(RECEIPTS.map((receipt) => [receipt.name, picture(receipt)]))
  for (const [name, png] of Object.entries(pictures)) write(`${name}.png`, png)

  const person = RECEIPTS[0]
  const page = chrome(turnedJpegPage(dataUrl('image/png', pictures[person.name])), ['--dump-dom'])
  const jpeg = /data:image\/jpeg;base64,([\w+/=]+)/.exec(page)?.[1]
  if (!jpeg) throw new Error('Chrome gave no JPEG.')
  write('rose-test-turned.jpg', withTurnNote(Buffer.from(jpeg, 'base64')))

  write('rose-test-no-text.png', picture({ ...person, name: 'no-text', height: 1200, texts: [] }))
  write(
    'rose-test-50-megapixels.png',
    picture({
      name: '50-megapixels',
      width: 8660,
      height: 5774,
      ground: '#ffffff',
      shapes: '',
      texts: [
        { text: 'Fifty megapixels', x: 1000, y: 1000, size: 400, color: '#000000' },
        { text: 'and a second line', x: 1000, y: 4500, size: 400, color: '#000000' },
      ],
    })
  )
  write('rose-test-tiny.png', picture({ ...person, name: 'tiny', width: 1080, height: 20, shapes: '', texts: [] }))
  const whole = pictures[person.name]
  write('rose-test-cut-short.png', whole.subarray(0, Math.floor(whole.length / 2)))
  write('rose-test-not-an-image.png', 'This is a text file with the name of an image.\n')
  write('rose-test-empty.png', '')
} finally {
  fs.rmSync(workDir, { recursive: true, force: true })
}
