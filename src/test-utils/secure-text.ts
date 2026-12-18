// For specs that store real secure-text values. Specs only: never import this from app code.

/** The same `iv:tag:ciphertext` value with one bit of its first tag byte flipped, as a corrupted row. */
export function withFlippedTag(enc: string): string {
  const [iv, tag, ct] = enc.split(':')
  const flipped = (parseInt(tag.slice(0, 2), 16) ^ 1).toString(16).padStart(2, '0')
  return `${iv}:${flipped}${tag.slice(2)}:${ct}`
}
