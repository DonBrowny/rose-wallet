import { concatBytes } from './bytes'
import type { StatementCrypto, StatementHashAlgorithm } from './types'

/**
 * A `spinHash` built from a plain hash function, one call per iteration. Fine where a
 * hash call is cheap (Node); a native loop is the alternative on a device.
 */
export function spinHashWith(
  hash: (algorithm: StatementHashAlgorithm, data: Uint8Array) => Uint8Array
): StatementCrypto['spinHash'] {
  return (algorithm, salt, password, spinCount) => {
    let digest = hash(algorithm, concatBytes(salt, password))
    const input = new Uint8Array(4 + digest.length)
    for (let i = 0; i < spinCount; i++) {
      input[0] = i & 0xff
      input[1] = (i >>> 8) & 0xff
      input[2] = (i >>> 16) & 0xff
      input[3] = (i >>> 24) & 0xff
      input.set(digest, 4)
      digest = hash(algorithm, input)
    }
    return digest
  }
}
