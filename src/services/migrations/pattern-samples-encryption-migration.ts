import { encryptPlainPatternSamples, hasPlainPatternSamples } from '@/utils/mmkv/pattern-samples'
import type { Migration } from './migration-runner'

/** Runs after smsEncryptionMigration, which makes the secret. */
export const patternSamplesEncryptionMigration: Migration = {
  id: 'pattern-samples-encryption',
  name: 'Encrypt the sample messages of the message formats',
  shouldRun: hasPlainPatternSamples,
  run: async () => encryptPlainPatternSamples(),
}
