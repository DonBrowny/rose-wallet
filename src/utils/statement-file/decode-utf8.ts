/**
 * Decode UTF-8 strictly: returns null on any invalid sequence (overlong forms, surrogates,
 * stray continuation bytes, cut-off sequences), so text in another encoding is not
 * silently mangled. A leading byte-order mark is dropped. Written out rather than using
 * TextDecoder, which Hermes may not provide.
 */
export function decodeUtf8(bytes: Uint8Array): string | null {
  let start = 0
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3

  const codeUnits: number[] = []
  let text = ''
  for (let i = start; i < bytes.length; ) {
    const first = bytes[i]
    let codePoint: number
    let length: number
    let min: number
    if (first < 0x80) {
      codePoint = first
      length = 1
      min = 0
    } else if (first >= 0xc2 && first < 0xe0) {
      codePoint = first & 0x1f
      length = 2
      min = 0x80
    } else if (first >= 0xe0 && first < 0xf0) {
      codePoint = first & 0x0f
      length = 3
      min = 0x800
    } else if (first >= 0xf0 && first < 0xf5) {
      codePoint = first & 0x07
      length = 4
      min = 0x10000
    } else {
      return null
    }
    if (i + length > bytes.length) return null

    for (let k = 1; k < length; k++) {
      const next = bytes[i + k]
      if ((next & 0xc0) !== 0x80) return null
      codePoint = (codePoint << 6) | (next & 0x3f)
    }
    if (codePoint < min || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return null

    if (codePoint >= 0x10000) {
      const offset = codePoint - 0x10000
      codeUnits.push(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff))
    } else {
      codeUnits.push(codePoint)
    }
    i += length

    // Flush in chunks: String.fromCharCode takes a limited number of arguments
    if (codeUnits.length >= 8192) {
      text += String.fromCharCode(...codeUnits)
      codeUnits.length = 0
    }
  }
  return text + String.fromCharCode(...codeUnits)
}
