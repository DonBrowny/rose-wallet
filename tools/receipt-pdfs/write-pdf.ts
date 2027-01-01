import { createHash } from 'crypto'

// Writes a PDF by hand: a few numbered objects, then a table of where each one is. It needs no library, and gives the
// same bytes each time.

/** The body of an object: text, or a stream with its entries. */
export type PdfObject = string | { dict: string; stream: Buffer }

export interface PdfPage {
  /** In points: 1/72 inch. */
  width: number
  height: number
  /** What is drawn, in PDF's own operators (drawing.ts). */
  content: string
  /** A quarter turn or two when it is shown, as a scanner writes it. */
  rotate?: number
  /** More entries of the page, such as its notes: `/Annots [...]`. */
  extra?: string
  /** An image the content can draw as /Photo: grey, one byte for each pixel. */
  photo?: { width: number; height: number; pixels: Buffer }
}

export interface PdfOptions {
  /** More objects, with their numbers from `FIRST_EXTRA` on. */
  objects?: PdfObject[]
  /** More entries of the document, such as its form: `/AcroForm 5 0 R`. */
  catalog?: string
  /** What the user has to type to open it. Empty: it opens for anyone, and only changing it needs the owner's password. */
  password?: { user: string; owner: string }
}

/** Objects 1 to 4 are the document, its list of pages, and the two fonts. */
export const FIRST_EXTRA = 5

const HEADER = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'

export function writePdf(pages: PdfPage[], { objects = [], catalog = '', password }: PdfOptions = {}): Buffer {
  const firstPage = FIRST_EXTRA + objects.length
  const pageObjects = pages.flatMap((page, index) => objectsOfPage(page, firstPage + index * 3))
  const kids = pages.map((_, index) => `${firstPage + index * 3} 0 R`)
  const all: PdfObject[] = [
    `<< /Type /Catalog /Pages 2 0 R ${catalog} >>`,
    `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    ...objects,
    ...pageObjects,
  ]
  return password ? withPassword(all, password) : fileOf(all)
}

/** Three objects: the page, what is drawn on it, and its photo. */
function objectsOfPage({ width, height, content, rotate, extra = '', photo }: PdfPage, number: number): PdfObject[] {
  return [
    [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents ${number + 1} 0 R`,
      `/Resources << /Font << /Regular 3 0 R /Bold 4 0 R >>${photo ? ` /XObject << /Photo ${number + 2} 0 R >>` : ''} >>`,
      rotate ? `/Rotate ${rotate}` : '',
      `${extra} >>`,
    ].join(' '),
    { dict: '', stream: Buffer.from(content, 'latin1') },
    photo
      ? {
          dict: `/Type /XObject /Subtype /Image /Width ${photo.width} /Height ${photo.height} /ColorSpace /DeviceGray /BitsPerComponent 8`,
          stream: photo.pixels,
        }
      : 'null',
  ]
}

function fileOf(objects: PdfObject[], trailer = ''): Buffer {
  const parts: Buffer[] = [Buffer.from(HEADER, 'latin1')]
  const places: number[] = []
  let length = parts[0].length
  function add(...added: (string | Buffer)[]) {
    for (const part of added) {
      const bytes = typeof part === 'string' ? Buffer.from(part, 'latin1') : part
      parts.push(bytes)
      length += bytes.length
    }
  }
  objects.forEach((object, index) => {
    places.push(length)
    add(`${index + 1} 0 obj\n`)
    if (typeof object === 'string') add(object)
    else add(`<< ${object.dict} /Length ${object.stream.length} >>\nstream\n`, object.stream, '\nendstream')
    add('\nendobj\n')
  })
  const table = length
  add(
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`,
    ...places.map((place) => `${String(place).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${trailer} >>\nstartxref\n${table}\n%%EOF\n`
  )
  return Buffer.concat(parts)
}

// PDF's first way of locking a file that every reader still opens: RC4 with 128 bits (revision 3 of its handler). Good
// enough for a test, and for nothing else.

const PADDING = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex')
/** Everything but printing is for the owner. */
const RIGHTS = -3900
const md5 = (...parts: Buffer[]) => createHash('md5').update(Buffer.concat(parts)).digest()
const padded = (password: string) => Buffer.concat([Buffer.from(password, 'latin1'), PADDING]).subarray(0, 32)

function rc4(key: Buffer, data: Buffer): Buffer {
  const state = Uint8Array.from({ length: 256 }, (_, index) => index)
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + state[i] + key[i % key.length]) & 255
    ;[state[i], state[j]] = [state[j], state[i]]
  }
  let i = 0
  let j = 0
  return Buffer.from(
    data.map((byte) => {
      i = (i + 1) & 255
      j = (j + state[i]) & 255
      ;[state[i], state[j]] = [state[j], state[i]]
      return byte ^ state[(state[i] + state[j]) & 255]
    })
  )
}

/** Fifty rounds for a key, and twenty of RC4 with a key that changes a little each time: so the handler says. */
const fiftyTimes = (hash: Buffer) => Array.from({ length: 50 }).reduce<Buffer>((last) => md5(last), hash)
const twentyTimes = (key: Buffer, data: Buffer) =>
  Array.from({ length: 20 }).reduce<Buffer>(
    (last, _, round) => rc4(Buffer.from(key.map((byte) => byte ^ round)), last),
    data
  )

function withPassword(objects: PdfObject[], { user, owner }: { user: string; owner: string }): Buffer {
  const id = md5(Buffer.from('rose-test'))
  const ownerEntry = twentyTimes(fiftyTimes(md5(padded(owner))), padded(user))
  const rights = Buffer.alloc(4)
  rights.writeInt32LE(RIGHTS)
  const key = fiftyTimes(md5(padded(user), ownerEntry, rights, id))
  const userEntry = Buffer.concat([twentyTimes(key, md5(PADDING, id)), Buffer.alloc(16)])

  const locked = objects.map((object, index) => {
    // Text in the other objects would have to be locked too: a file with a password has none.
    if (typeof object === 'string') return object
    const number = index + 1
    const place = Buffer.from([number, number >> 8, number >> 16, 0, 0])
    return { ...object, stream: rc4(md5(key, place), object.stream) }
  })
  const lock = `<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${RIGHTS} /O <${ownerEntry.toString('hex')}> /U <${userEntry.toString('hex')}> >>`
  return fileOf(locked, `/Encrypt ${lock} /ID [<${id.toString('hex')}> <${id.toString('hex')}>]`)
}
