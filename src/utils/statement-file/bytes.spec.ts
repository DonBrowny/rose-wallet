import { base64ToBytes, bytesToBase64 } from './bytes'

describe('base64', () => {
  it.each([
    [[], ''],
    [[0x66], 'Zg=='],
    [[0x66, 0x6f], 'Zm8='],
    [[0x66, 0x6f, 0x6f], 'Zm9v'],
    [[0xff, 0xfe, 0x00, 0x01], '//4AAQ=='],
  ])('encodes %j as %s', (bytes, text) => {
    expect(bytesToBase64(new Uint8Array(bytes))).toBe(text)
    expect([...base64ToBytes(text)]).toEqual(bytes)
  })

  it('matches Node for every byte value', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, index) => index)

    expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'))
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })
})
