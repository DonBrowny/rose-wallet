import { createDecipheriv, createHash } from 'crypto'
import { spinHashWith } from './spin-hash-with'
import type { StatementCrypto, StatementHashAlgorithm } from './types'

// Node only: the local statement command and specs. Never import this from app code;
// the app builds its StatementCrypto on react-native-quick-crypto (#61).

function hash(algorithm: StatementHashAlgorithm, data: Uint8Array): Uint8Array {
  return new Uint8Array(createHash(algorithm.toLowerCase()).update(data).digest())
}

export const nodeStatementCrypto: StatementCrypto = {
  hash,
  spinHash: spinHashWith(hash),
  aesCbcDecrypt(key, iv, data) {
    const decipher = createDecipheriv(`aes-${key.length * 8}-cbc`, key, iv).setAutoPadding(false)
    return new Uint8Array(Buffer.concat([decipher.update(data), decipher.final()]))
  },
}
