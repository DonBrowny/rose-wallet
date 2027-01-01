// The shape of a seed: a dataset for device tests, written as code in seeds/. Dates are relative to the
// moment the seed is loaded (see relative-date.ts), and resolved then.
import type { FormatDecider, PatternStatus, TransactionSource, TransactionType } from '@/db/schema'
import type { StatementTemplate } from '@/utils/statement/types'
import type { RelativeDate } from './relative-date'

export interface SeedCategory {
  id: number
  name: string
  /** On the home strip (categories.is_favorite). */
  favorite?: boolean
  /**
   * The look, at a schema that has it (0007 and later). Left out: color_slot -1, "not chosen yet", and the
   * app's categoryLookMigration gives it one at start, as it does for a category from before 0007.
   */
  look?: { icon: string | null; slot: number }
}

export interface SeedMerchant {
  id: number
  name: string
  /** Remembered category for the merchant (merchant_category_groups). */
  categoryId?: number
  /** Keys of its other names (merchant_aliases): "demo plants". */
  otherNames?: string[]
}

export interface SeedStatement {
  id: number
  templateId: string
  templateName: string
  bank: string
  account: string
  fileName: string
}

/** A statement template the user made (statement_templates). Its id is the row id, as in the app. */
export interface SeedTemplate {
  id: number
  template: Omit<StatementTemplate, 'id'>
}

export interface SeedTransaction {
  id: number
  amount: number
  /** Default: debit. */
  type?: TransactionType
  merchantId: number
  categoryId: number | null
  at: RelativeDate
  source: TransactionSource
  /** For source 'statement': the statement_imports row. SMS rows have no message (no SMS body in seeds). */
  statementId?: number
  bank?: string
  account?: string
  /** The bank's number of the payment, as the app stores it: without leading zeros. */
  reference?: string
  isTransfer?: boolean
  /** Soft-deleted (transactions.deleted_at), at the same moment as `at`. */
  deleted?: boolean
}

/** A message format (patterns). It has no messages: seeds hold no SMS text. */
export interface SeedFormat {
  id: number
  /** With <AMT> and <MERCHANT> as placeholders. */
  template: string
  status: PatternStatus
  /** As stored. Default: the direction of the template, as the app gives it (formatDirection), else money out. */
  type?: TransactionType
  /**
   * Who decided about it (#282). Default: the user for a format approved or ignored, as the migration that added the
   * column gives it, and nobody for a draft. Left out of a schema from before that migration.
   */
  decidedBy?: FormatDecider | null
}

/** MMKV settings the app needs to open on Home. Written on the device by the dev-only seed-settings link. */
export interface SeedSettings {
  onboardingCompleted: boolean
  gettingStartedSeen: boolean
  /** null removes the saved budget: Home then asks for one (the budget prompt). */
  monthlyBudget: number | null
  /**
   * The last scan that read the inbox, in whole days before the load (Home's "Last scan was 5 days ago" from 3). null:
   * never scanned. Default 0, a scan at load time: no banner, and the next scan reads from three days back, whatever an
   * earlier run left.
   */
  lastScanDaysAgo?: number | null
}

export interface SeedData {
  categories: SeedCategory[]
  merchants: SeedMerchant[]
  statements?: SeedStatement[]
  templates?: SeedTemplate[]
  transactions: SeedTransaction[]
  formats?: SeedFormat[]
}

export interface Seed {
  name: string
  description: string
  settings: SeedSettings
  /** false: the app starts without SMS access. Default: with it. */
  smsAccess?: boolean
  /** Default: every migration. A seed written at an older schema (legacy-categories) names its tag. */
  defaultAt?: string
  /** The rows. A function of the load time for seeds that work their amounts out then (pace seeds). */
  data: SeedData | ((now: Date) => SeedData)
  /**
   * What Home should show today, said before the app starts: printed by the loader. `skip` says the seed
   * cannot reach its state today (a pace seed on day 1 to 3), so a flow that depends on it is skipped.
   */
  expectation?: (now: Date) => { message: string; skip?: string }
}

export function seedData(seed: Seed, now: Date): SeedData {
  return typeof seed.data === 'function' ? seed.data(now) : seed.data
}
