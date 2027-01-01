import { categoryLookMigration } from './category-look-migration'
import { formatDirectionMigration } from './format-direction-migration'
import { formatLinksMigration } from './format-links-migration'
import { Migration } from './migration-runner'
import { normalizerRecomputeMigration } from './normalizer-recompute-migration'
import { patternSamplesEncryptionMigration } from './pattern-samples-encryption-migration'
import { receiptCleanUp } from './receipt-clean-up'
import { screenshotCleanUp } from './screenshot-clean-up'
import { smsEncryptionMigration } from './sms-encryption-migration'

export const appMigrations: Migration[] = [
  smsEncryptionMigration,
  patternSamplesEncryptionMigration,
  normalizerRecomputeMigration,
  formatDirectionMigration,
  formatLinksMigration,
  categoryLookMigration,
  screenshotCleanUp,
  receiptCleanUp,
]

export { runMigrations } from './migration-runner'
export type { Migration, MigrationRunnerResult } from './migration-runner'
