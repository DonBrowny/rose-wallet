import { block, line, text } from './drawing'
import { FIRST_EXTRA, writePdf, type PdfPage } from './write-pdf'

// The made-up PDFs of .maestro/files/receipts. Every shop, name, number and amount is invented.

const A4 = { width: 595, height: 842 }
const BRAND = [0.36, 0.2, 0.42] as const
export const PASSWORD = 'rose-test-password'

interface Item {
  what: string
  price: string
}

const ITEMS: Item[] = [
  { what: 'Paper lantern, large', price: 'Rs. 640.00' },
  { what: 'Brass lamp oil, 1 litre', price: 'Rs. 285.00' },
  { what: 'Cotton wicks, pack of 50', price: 'Rs. 74.50' },
]

function head(title: string, { width, height }: { width: number; height: number }): string[] {
  return [
    block(0, height - 96, width, 96, BRAND),
    text(40, height - 52, 24, 'Test Lantern Works', { bold: true, color: [1, 1, 1] }),
    text(40, height - 74, 11, title, { color: [1, 1, 1] }),
  ]
}

function items(list: Item[], top: number): string[] {
  return list.flatMap(({ what, price }, index) => [
    text(40, top - index * 34, 13, what),
    text(440, top - index * 34, 13, price),
    line(40, top - index * 34 - 12, 515),
  ])
}

function invoice(note: string): PdfPage {
  const content = [
    ...head('Invoice TEST-0001', A4),
    text(40, 700, 12, 'For: Demo Customer, 1 Example Lane'),
    ...items(ITEMS, 640),
    text(40, 510, 16, 'Total', { bold: true }),
    text(440, 510, 16, 'Rs. 999.50', { bold: true }),
    text(40, 60, 10, note),
  ]
  return { ...A4, content: content.join('\n') }
}

function numbered(page: number, count: number, photo?: PdfPage['photo']): PdfPage {
  const content = [
    ...head('Warranty terms', A4),
    text(40, 640, 40, `Page ${page} of ${count}`, { bold: true }),
    ...Array.from({ length: 12 }, (_, row) =>
      text(40, 580 - row * 26, 12, `${page}.${row + 1} A made-up line of these terms.`)
    ),
    photo ? 'q 300 0 0 200 40 40 cm /Photo Do Q' : '',
  ]
  return { ...A4, content: content.join('\n'), photo }
}

/** Pages that say their number. With `photoBytes`, each has a scan of so many bytes that no packing makes smaller. */
export function manyPages(count: number, photoBytes = 0): Buffer {
  const pages = Array.from({ length: count }, (_, index) => {
    const height = Math.floor(photoBytes / 500)
    return numbered(
      index + 1,
      count,
      height ? { width: 500, height, pixels: noise(500 * height, index + 1) } : undefined
    )
  })
  return writePdf(pages)
}

function noise(length: number, seed: number): Buffer {
  let state = seed
  return Buffer.from(Uint8Array.from({ length }, () => (state = (Math.imul(state, 1103515245) + 12345) >>> 0) >>> 24))
}

/** A till's roll: 80 mm wide and over two metres long. */
function longRoll(): Buffer {
  const height = 6000
  const rows = Array.from({ length: 60 }, (_, index) => [
    text(12, height - 90 - index * 94, 9, `${index + 1}. Made-up thing`),
    text(170, height - 90 - index * 94, 9, `Rs. ${index + 10}.00`),
  ]).flat()
  const content = [
    text(12, height - 40, 14, 'Test Lantern Works', { bold: true }),
    ...rows,
    text(12, 200, 14, 'Total  Rs. 2,370.00', { bold: true }),
    block(12, 40, 202, 100, BRAND),
  ]
  return writePdf([{ width: 226, height, content: content.join('\n') }])
}

/** Stored upright, with a note to turn it: 842 by 595 when it is shown. */
function turnedPage(): Buffer {
  const wide = { width: A4.height, height: A4.width }
  const content = [
    // The page's own turn, taken back for what is drawn.
    'q 0 1 -1 0 595 0 cm',
    ...head('Repair note, wider than it is high', wide),
    ...items(ITEMS, 420),
    'Q',
  ]
  return writePdf([{ ...A4, content: content.join('\n'), rotate: 90 }])
}

/** One of each kind of form field and note, with the look it brings (AP) and without one. */
function formAndNotes(): Buffer {
  const look = (width: number, height: number, content: string) => ({
    dict: `/Type /XObject /Subtype /Form /BBox [0 0 ${width} ${height}] /Resources << /Font << /Regular 3 0 R /Bold 4 0 R >> >>`,
    stream: Buffer.from(content, 'latin1'),
  })
  const place = (top: number, height = 24) => `/Rect [300 ${top} 540 ${top + height}] /F 4`
  const [form, fieldLook, tickLook, stampLook, ...widgets] = Array.from({ length: 11 }, (_, i) => FIRST_EXTRA + i)
  const text12 = '/DA (/Regular 12 Tf 0 g)'
  const annotations = [
    `/Subtype /Widget /FT /Tx /T (a) /V (Field with a look) ${text12} ${place(640)} /AP << /N ${fieldLook} 0 R >>`,
    `/Subtype /Widget /FT /Tx /T (b) /V (Field without a look) ${text12} ${place(590)}`,
    `/Subtype /Widget /FT /Btn /T (c) /V /Yes /AS /Yes /Rect [300 540 324 564] /F 4 /AP << /N << /Yes ${tickLook} 0 R >> >>`,
    `/Subtype /Stamp ${place(480, 36)} /AP << /N ${stampLook} 0 R >>`,
    `/Subtype /FreeText /Contents (Note without a look) ${text12} ${place(430)}`,
    `/Subtype /Highlight /C [1 0.9 0.2] /Rect [40 380 280 400] /F 4 /QuadPoints [40 400 280 400 40 380 280 380]`,
    `/Subtype /Text /Contents (A sticky note) /Rect [300 330 324 354] /F 4`,
  ]
  const labels = ['Text field, with a look', 'Text field, without', 'Tick box, with a look', 'Stamp, with a look']
  const more = ['Written note, without', 'Highlighted text, without', 'Sticky note, without']
  const content = [
    ...head('A form with notes', A4),
    ...[...labels, ...more].map((label, row) => text(40, [646, 596, 546, 492, 436, 386, 336][row], 13, label)),
  ]
  const page = {
    ...A4,
    content: content.join('\n'),
    extra: `/Annots [${widgets.map((number) => `${number} 0 R`).join(' ')}]`,
  }
  const fields = widgets.slice(0, 3).map((number) => `${number} 0 R`)
  return writePdf([page], {
    catalog: `/AcroForm ${form} 0 R`,
    objects: [
      `<< /Fields [${fields.join(' ')}] /DR << /Font << /Regular 3 0 R >> >> ${text12} >>`,
      look(240, 24, `${block(0, 0, 240, 24, [0.88, 0.92, 1])}\n${text(6, 7, 12, 'Field with a look')}`),
      look(24, 24, `${block(0, 0, 24, 24, [0.88, 0.92, 1])}\n${text(7, 6, 16, 'x', { bold: true })}`),
      look(240, 36, `${block(0, 0, 240, 36, [1, 0.86, 0.84])}\n${text(12, 11, 18, 'PAID (stamp)', { bold: true })}`),
      ...annotations.map((annotation) => `<< /Type /Annot ${annotation} >>`),
    ],
  })
}

const twoPages = writePdf([invoice('Page 1 of 2'), numbered(2, 2)])
const onePage = writePdf([invoice('A made-up invoice for the tests of Rose Wallet.')])

/** The right end, and nothing between that and the start that is an object. */
function damaged(): Buffer {
  const start = onePage.indexOf('1 0 obj')
  const end = onePage.lastIndexOf('startxref')
  return Buffer.concat([onePage.subarray(0, start), noise(end - start, 7), onePage.subarray(end)])
}

/** Two pages by its list, and spaces where the second one is. Android 15 opens it, with a page of 0 by 0. */
function lostPage(): Buffer {
  const start = twoPages.lastIndexOf('<< /Type /Page /Parent')
  const end = twoPages.indexOf('endobj', start)
  return Buffer.concat([twoPages.subarray(0, start), Buffer.alloc(end - start, ' '), twoPages.subarray(end)])
}

export const PDFS: Record<string, Buffer> = {
  'rose-test-one-page.pdf': onePage,
  'rose-test-two-pages.pdf': twoPages,
  'rose-test-40-pages.pdf': manyPages(40),
  'rose-test-very-long.pdf': longRoll(),
  'rose-test-turned.pdf': turnedPage(),
  'rose-test-form.pdf': formAndNotes(),
  'rose-test-password.pdf': writePdf([invoice('Locked')], { password: { user: PASSWORD, owner: 'rose-test-owner' } }),
  'rose-test-owner-password.pdf': writePdf([invoice('Opens for anyone. Changing it needs a password.')], {
    password: { user: '', owner: 'rose-test-owner' },
  }),
  'rose-test-cut-short.pdf': onePage.subarray(0, Math.floor(onePage.length / 2)),
  'rose-test-damaged.pdf': damaged(),
  'rose-test-lost-page.pdf': lostPage(),
  'rose-test-no-pages.pdf': writePdf([]),
}
