import { pageMark } from '@/dev/draw-pdf'
import * as fs from 'fs'
import * as path from 'path'
import { PDFS } from './pdfs'

// The mark that a screen flow waits for is the mark of a picture that is committed, so that the flow says what is
// drawn and not only that it is the same as last time.

const REPO_ROOT = path.join(__dirname, '../..')
const FILES = path.join(REPO_ROOT, '.maestro/files/receipts')
const DRAWN = path.join(__dirname, 'drawn')
/** On one line, because Prettier breaks the longer ones. */
const flow = fs.readFileSync(path.join(REPO_ROOT, '.maestro/screens/draw-pdf.yaml'), 'utf8').replace(/\s+/g, ' ')

/** The first page of each PDF that opens, with the size of its picture: 480 wide, in the page's proportions. */
const FIRST_PAGES: Record<string, [width: number, height: number]> = {
  'rose-test-one-page': [480, 679],
  'rose-test-two-pages': [480, 679],
  'rose-test-40-pages': [480, 679],
  'rose-test-very-long': [480, 12743],
  'rose-test-turned': [480, 339],
  'rose-test-form': [480, 679],
  'rose-test-owner-password': [480, 679],
}

/** From the JPEG's own frame: the height comes first. */
function sizeOf(jpeg: Buffer): [width: number, height: number] {
  const frame = jpeg.indexOf(Buffer.from([0xff, 0xc0]))
  return [jpeg.readUInt16BE(frame + 7), jpeg.readUInt16BE(frame + 5)]
}

it.each(Object.keys(PDFS))('has committed %s as the generator makes it', (name) => {
  expect(fs.readFileSync(path.join(FILES, name)).equals(PDFS[name])).toBe(true)
})

it.each(Object.entries(FIRST_PAGES))('waits for the mark of the expected picture of %s', (name, size) => {
  const picture = fs.readFileSync(path.join(DRAWN, `${name}.jpg`))

  expect(sizeOf(picture)).toEqual(size)
  expect(flow).toContain(`FILE: ${name}.pdf, MARK: '${pageMark(picture)}'`)
})

it('waits for the marks of the first and the last page when both are asked for at once', () => {
  const [first, last] = ['rose-test-40-pages', 'rose-test-40-pages-last'].map((name) =>
    pageMark(fs.readFileSync(path.join(DRAWN, `${name}.jpg`)))
  )

  expect(flow).toContain(`text: '${first} and ${last}'`)
})

it('has an expected picture or a named error for every PDF', () => {
  const refused = [...flow.matchAll(/FILE: (\S+)\.pdf, ERROR: '(\w+)'/g)].map(([, name, error]) => [name, error])

  expect(Object.fromEntries(refused)).toEqual({
    'rose-test-password': 'NEEDS_PASSWORD',
    'rose-test-cut-short': 'DAMAGED',
    'rose-test-damaged': 'DAMAGED',
    'rose-test-lost-page': 'DAMAGED',
    'rose-test-no-pages': 'DAMAGED',
  })
  expect([...refused.map(([name]) => name), ...Object.keys(FIRST_PAGES)].sort()).toEqual(
    Object.keys(PDFS)
      .map((name) => name.replace('.pdf', ''))
      .sort()
  )
})
