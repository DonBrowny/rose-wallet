import { categoryLookMigration } from './category-look-migration'
import { Migration } from './migration-runner'
import { normalizerRecomputeMigration } from './normalizer-recompute-migration'
import { patternSamplesEncryptionMigration } from './pattern-samples-encryption-migration'
import { smsEncryptionMigration } from './sms-encryption-migration'

export const appMigrations: Migration[] = [
  smsEncryptionMigration,
  patternSamplesEncryptionMigration,
  normalizerRecomputeMigration,
  categoryLookMigration,
]

export { runMigrations } from './migration-runner'
export type { Migration, MigrationRunnerResult } from './migration-runner'
