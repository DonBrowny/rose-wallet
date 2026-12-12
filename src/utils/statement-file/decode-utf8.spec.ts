import { decodeUtf8 } from './decode-utf8'

describe('decodeUtf8', () => {
  it('decodes ASCII and multi-byte characters', () => {
    const text = 'CAFÉ ₹1,234 😀'
    expect(decodeUtf8(new TextEncoder().encode(text))).toBe(text)
  })

  it('drops a leading byte-order mark', () => {
    expect(decodeUtf8(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBe('A')
  })

  it('decodes long text', () => {
    const text = 'Date,Narration,₹\n'.repeat(5000)
    expect(decodeUtf8(new TextEncoder().encode(text))).toBe(text)
  })

  it.each([
    ['a Windows-1252 byte', [0x43, 0x41, 0x46, 0xc9]],
    ['a stray continuation byte', [0x80]],
    ['a cut-off sequence', [0xe2, 0x82]],
    ['an overlong form', [0xc0, 0xaf]],
    ['a surrogate', [0xed, 0xa0, 0x80]],
    ['a code point past U+10FFFF', [0xf4, 0x90, 0x80, 0x80]],
  ])('returns null for %s', (_label, bytes) => {
    expect(decodeUtf8(new Uint8Array(bytes))).toBeNull()
  })
})
