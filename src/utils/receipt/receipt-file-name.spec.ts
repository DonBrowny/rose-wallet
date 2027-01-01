import { receiptFileName } from './receipt-file-name'

const PHOTO = {
  kind: 'photo' as const,
  ownName: null,
  merchantName: 'Kaveri Electronics',
  date: new Date(2026, 11, 12, 23, 50),
}
const PDF = { ...PHOTO, kind: 'pdf' as const }

it('says the merchant and the day', () => {
  expect(receiptFileName(PHOTO)).toBe('Receipt Kaveri Electronics 12 Dec 2026.jpg')
  expect(receiptFileName(PDF)).toBe('Receipt Kaveri Electronics 12 Dec 2026.pdf')
})

it('leaves out what is not known', () => {
  expect(receiptFileName({ ...PHOTO, merchantName: 'Unknown' })).toBe('Receipt 12 Dec 2026.jpg')
  expect(receiptFileName({ ...PHOTO, merchantName: null, date: null })).toBe('Receipt.jpg')
})

it('gives a PDF its own name back', () => {
  expect(receiptFileName({ ...PDF, ownName: 'Invoice_1187.PDF' })).toBe('Invoice_1187.pdf')
  expect(receiptFileName({ ...PDF, ownName: 'invoice' })).toBe('invoice.pdf')
})

it.each([
  ['a path', '../../databases/a.pdf', 'databases a.pdf'],
  ['what an address or a folder reads as something else', 'a%2Fb#c?d:e*.pdf', 'a 2Fb c d e.pdf'],
  ['a hidden file', '.invoice.pdf', 'invoice.pdf'],
  ['letters that turn the text around, or a new line', 'a\u202Efdp\n.exe', 'a fdp .exe.pdf'],
  ['nothing that can be a name', '///.pdf', 'Receipt Kaveri Electronics 12 Dec 2026.pdf'],
  ['no name at all', '', 'Receipt Kaveri Electronics 12 Dec 2026.pdf'],
])('keeps out of a file name: %s', (_, ownName, expected) => {
  expect(receiptFileName({ ...PDF, ownName })).toBe(expected)
})

it('is never longer than a file name can be, in any script', () => {
  for (const letter of ['a', 'வ', '🧾']) {
    const name = receiptFileName({ ...PHOTO, merchantName: letter.repeat(300) })
    expect(Buffer.byteLength(name)).toBeLessThanOrEqual(255)
    expect(name).toMatch(/^Receipt .* 12 Dec 2026\.jpg$/)
    expect(name).not.toContain('\uFFFD')
  }
})
