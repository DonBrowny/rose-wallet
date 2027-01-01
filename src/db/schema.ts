import type { ImageBox } from '@/types/read-image'
import type { ReceiptKind } from '@/types/receipt'
import type { ScreenshotMarks } from '@/types/screenshot'
import { AnySQLiteColumn, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const PATTERN_STATUSES = ['needs-review', 'approved', 'rejected'] as const
export type PatternStatus = (typeof PATTERN_STATUSES)[number]
export const PATTERN_STATUS = {
  NeedsReview: 'needs-review',
  Approved: 'approved',
  Rejected: 'rejected',
} as const satisfies Record<string, PatternStatus>

/**
 * Who decided about a format (#282): the user (on the teaching screen, Stop using, Bring back, Ask me again), or Rose,
 * which approves a format by itself after three Adds that it read right. Null: nobody yet, a draft.
 */
export const FORMAT_DECIDERS = ['user', 'rose'] as const
export type FormatDecider = (typeof FORMAT_DECIDERS)[number]
export const FORMAT_DECIDER = {
  User: 'user',
  Rose: 'rose',
} as const satisfies Record<string, FormatDecider>

export const TRANSACTION_TYPES = ['debit', 'credit'] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]
export const TRANSACTION_TYPE = {
  Debit: 'debit',
  Credit: 'credit',
} as const satisfies Record<string, TransactionType>

export const SMS_MATCH_STATUSES = ['matched', 'unmatched', 'ignored', 'skipped', 'format-ignored'] as const
export type SmsMatchStatus = (typeof SMS_MATCH_STATUSES)[number]
export const SMS_MATCH_STATUS = {
  Matched: 'matched',
  Unmatched: 'unmatched',
  // Noise: Rose itself found no spend in it. Before the user's skips had a status of their own, they had this one too.
  Ignored: 'ignored',
  // The user skipped it in the review. It can be brought back.
  Skipped: 'skipped',
  // Held back while its message format is ignored: unmatched again when the format is brought back.
  FormatIgnored: 'format-ignored',
} as const satisfies Record<string, SmsMatchStatus>

// Where a transaction row came from. `source_id` points into a different table per
// source: sms_messages for 'sms', statement_imports for 'statement', null for 'manual' and 'screenshot'
// (screenshots points to its transaction, whatever brought that one).
export const TRANSACTION_SOURCES = ['sms', 'statement', 'email', 'manual', 'screenshot'] as const
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number]
export const TRANSACTION_SOURCE = {
  Sms: 'sms',
  Statement: 'statement',
  Email: 'email',
  Manual: 'manual',
  Screenshot: 'screenshot',
} as const satisfies Record<string, TransactionSource>

// The payment app a screenshot is of.
export const SCREENSHOT_APPS = ['gpay', 'bhim', 'unknown'] as const
export type ScreenshotApp = (typeof SCREENSHOT_APPS)[number]

export const smsMessages = sqliteTable(
  'sms_messages',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sender: text('sender').notNull(),
    body: text('body').notNull(),
    dateTime: integer('date_time', { mode: 'timestamp' }).notNull(),
    matchStatus: text('match_status', { enum: SMS_MATCH_STATUSES }).notNull().default('unmatched'),
    // MurmurHash32 of the plaintext sender|date|body — dedupe key so overlapping
    // sync windows never enqueue the same SMS twice. Null on rows predating it.
    smsHash: text('sms_hash'),
    // The user took its expense back (Undo, Move to review), so a scan never adds it by itself again.
    takenBack: integer('taken_back', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => ({
    uniqueSmsHash: uniqueIndex('unique_sms_hash').on(table.smsHash),
  })
)

/** colorSlot of a category whose look has not been chosen yet. See categories.colorSlot. */
export const UNASSIGNED_COLOR_SLOT = -1

export const merchants = sqliteTable('merchants', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  // What the user chose for its new spends in Settings › Merchants: always ask, or always this category. With neither,
  // Rose learns it from past expenses (sureCategory). A category in merchant_category_groups is only a suggestion.
  alwaysAsk: integer('always_ask', { mode: 'boolean' }).notNull().default(false),
  chosenCategoryId: integer('chosen_category_id').references((): AnySQLiteColumn => categories.id),
})

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  parentId: integer('parent_id').references((): AnySQLiteColumn => categories.id),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  // A key of CATEGORY_ICONS (src/utils/category/category-icons.ts), or null to show the name's
  // first letter.
  icon: text('icon'),
  // Index into theme.categories (0 to 9). -1 means "not chosen yet": the column was added to
  // existing rows with it, and the categoryLookMigration app migration gives each such row a slot.
  colorSlot: integer('color_slot').notNull().default(UNASSIGNED_COLOR_SLOT),
})

export const merchantCategoryGroups = sqliteTable('merchant_category_groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  merchantId: integer('merchant_id')
    .references(() => merchants.id)
    .notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id)
    .notNull(),
})

// One spelling of a merchant ("RAJAN DA" in a statement, "Rajan Dairy" in an SMS)
// mapped to its single merchants row. alias_key is the normalized spelling.
export const merchantAliases = sqliteTable(
  'merchant_aliases',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    aliasKey: text('alias_key').notNull(),
    merchantId: integer('merchant_id')
      .references(() => merchants.id)
      .notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    uniqueAliasKey: uniqueIndex('unique_merchant_aliases_alias_key').on(table.aliasKey),
  })
)

// Names the user said are not a merchant's ("Same as Swiggy?" No), so that they are not asked about it again.
export const merchantAliasRejections = sqliteTable(
  'merchant_alias_rejections',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    aliasKey: text('alias_key').notNull(),
    merchantId: integer('merchant_id')
      .references(() => merchants.id)
      .notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    uniqueRejection: uniqueIndex('unique_merchant_alias_rejections').on(table.aliasKey, table.merchantId),
  })
)

export const transactions = sqliteTable(
  'transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    smsId: integer('sms_id').references(() => smsMessages.id),
    amount: real('amount').notNull(),
    currency: text('currency').notNull().default('INR'),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    // Free text; for statement rows this holds the raw narration.
    description: text('description'),
    categoryId: integer('category_id').references(() => categories.id),
    merchantId: integer('merchant_id').references(() => merchants.id),
    // When the money moved. Nullable only so the column could be added to existing
    // rows; the migration backfills it from sms_messages.date_time.
    occurredAt: integer('occurred_at', { mode: 'timestamp' }),
    source: text('source', { enum: TRANSACTION_SOURCES }).notNull().default('sms'),
    // No foreign key: the target table depends on `source` (see TRANSACTION_SOURCES).
    sourceId: integer('source_id'),
    bank: text('bank'),
    // Last 4 digits only.
    account: text('account'),
    // Bank transaction id: a UPI / IMPS ref (digits only, no leading zeros) or an
    // NEFT / RTGS UTR (upper case).
    refNumber: text('ref_number'),
    // Sub-transactions, one level deep (a parent never has a parent).
    parentId: integer('parent_id').references((): AnySQLiteColumn => transactions.id),
    // Moves money between the user's own accounts; not spending by itself.
    isTransfer: integer('is_transfer', { mode: 'boolean' }).notNull().default(false),
    // The start of the scan that added it without asking, the same for all that scan added. Null when the user added it.
    addedByScanAt: integer('added_by_scan_at', { mode: 'timestamp' }),
    // Soft delete, so re-importing a statement cannot bring the row back.
    deletedAt: integer('deleted_at', { mode: 'timestamp' }),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    occurredAtIdx: index('transactions_occurred_at_idx').on(table.occurredAt),
    refNumberIdx: index('transactions_ref_number_idx').on(table.refNumber),
  })
)

// The payment screenshot kept with a transaction, whatever brought the transaction. The image is an encrypted file of its
// own (src/services/screenshots), which Android's backup leaves out.
export const screenshots = sqliteTable(
  'screenshots',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // The cascade works only on a connection that enforces foreign keys, and the app's does not always. A row that is
    // left behind goes with its file in cleanUpScreenshots.
    transactionId: integer('transaction_id')
      .references(() => transactions.id, { onDelete: 'cascade' })
      .notNull(),
    // The file's name, without its folder.
    file: text('file').notNull(),
    // Of the stored image, in pixels. The crop and the marks are in pixels of it too.
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    crop: text('crop', { mode: 'json' }).$type<ImageBox>().notNull(),
    marks: text('marks', { mode: 'json' }).$type<ScreenshotMarks>().notNull(),
    // What Rose read in the image, as encrypted JSON. The transaction's own values can be edited later.
    reading: text('reading').notNull(),
    app: text('app', { enum: SCREENSHOT_APPS }).notNull(),
  },
  (table) => ({
    uniqueTransaction: uniqueIndex('unique_screenshots_transaction_id').on(table.transactionId),
  })
)

// A photo is any image: the names of ReceiptKind (src/types/receipt.ts).
export const RECEIPT_KINDS = ['photo', 'pdf'] as const satisfies readonly ReceiptKind[]

// The receipts kept with a transaction, whatever brought it: a photo or a PDF each, MAX_RECEIPTS at most (insertReceipt).
// Each has two encrypted files of its own (src/services/receipts), which Android's backup leaves out.
export const receipts = sqliteTable(
  'receipts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    // As for screenshots, the cascade does not always work: a row that is left behind goes in cleanUpReceipts.
    transactionId: integer('transaction_id')
      .references(() => transactions.id, { onDelete: 'cascade' })
      .notNull(),
    // Its place among the receipts of its transaction, from 1. One that was removed leaves a gap.
    position: integer('position').notNull(),
    kind: text('kind', { enum: RECEIPT_KINDS }).notNull(),
    // The files' names, without their folder: all of it, and a small picture of it.
    file: text('file').notNull(),
    previewFile: text('preview_file').notNull(),
    // Of the stored image in pixels, or of a PDF's first page in points. The small picture has the same shape.
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    // 1 for a photo.
    pageCount: integer('page_count').notNull(),
    // What a PDF was called when it was chosen, encrypted. It is shared under it.
    name: text('name'),
    addedAt: integer('added_at', { mode: 'timestamp' }).notNull(),
  },
  (table) => ({
    uniquePosition: uniqueIndex('unique_receipts_position').on(table.transactionId, table.position),
  })
)

/** What a scan can fill on an expense that it links a message to. */
export const SCAN_LINK_FIELDS = ['smsId', 'bank', 'account'] as const
export type ScanLinkField = (typeof SCAN_LINK_FIELDS)[number]

// A message that a scan found to be of a payment Rose already had, so it added nothing and asked nothing. Undo needs to
// know which transaction that is and what the scan filled there: another message may be the transaction's own (sms_id).
export const scanLinks = sqliteTable('scan_links', {
  smsId: integer('sms_id')
    .primaryKey()
    .references(() => smsMessages.id),
  transactionId: integer('transaction_id')
    .references(() => transactions.id, { onDelete: 'cascade' })
    .notNull(),
  // The start of that scan, as in transactions.added_by_scan_at.
  scanAt: integer('scan_at', { mode: 'timestamp' }).notNull(),
  // The fields that were blank before, and are blank again after Undo.
  filled: text('filled', { mode: 'json' }).$type<ScanLinkField[]>().notNull(),
})

// One row per imported statement file; the target of transactions.source_id for
// source = 'statement'. template_name is copied so the row still reads correctly
// after the template is edited or deleted.
export const statementImports = sqliteTable('statement_imports', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // statement_templates.id for a user template, or a bundled default's id. No FK,
  // since defaults are bundled JSON rather than rows.
  templateId: text('template_id').notNull(),
  templateName: text('template_name').notNull(),
  bank: text('bank'),
  account: text('account'),
  fileName: text('file_name').notNull(),
  periodStart: integer('period_start', { mode: 'timestamp' }),
  periodEnd: integer('period_end', { mode: 'timestamp' }),
  rowCount: integer('row_count').notNull().default(0),
  insertedCount: integer('inserted_count').notNull().default(0),
  duplicateCount: integer('duplicate_count').notNull().default(0),
  importedAt: integer('imported_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// Templates created by the user. Defaults ship as bundled JSON, not rows.
export const statementTemplates = sqliteTable('statement_templates', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  bank: text('bank'),
  // JSON-encoded template definition.
  definition: text('definition').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

export const patterns = sqliteTable(
  'patterns',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    groupingPattern: text('grouping_pattern').notNull(),
    extractionPattern: text('extraction_pattern').notNull(),
    // Unused since diff-based extraction replaced compiled regexes; kept so no migration is needed.
    extractionRegex: text('extraction_regex'),
    sender: text('sender'),
    normalizerVersion: integer('normalizer_version').notNull().default(1),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull().default('debit'),
    status: text('status', { enum: PATTERN_STATUSES }).notNull().default('needs-review'),
    // Who decided about it: see FORMAT_DECIDERS. A format approved or ignored before #282 was decided by the user.
    decidedBy: text('decided_by', { enum: FORMAT_DECIDERS }),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    usageCount: integer('usage_count').notNull().default(0),
    lastUsedAt: integer('last_used_at', { mode: 'timestamp' }),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    uniquePatternName: uniqueIndex('unique_patterns_name').on(table.name),
  })
)

export const patternSmsGroup = sqliteTable('pattern_sms_group', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  patternId: integer('pattern_id')
    .references(() => patterns.id)
    .notNull(),
  smsId: integer('sms_id')
    .references(() => smsMessages.id)
    .notNull(),
  confidence: real('confidence').notNull().default(1.0),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

export type SmsMessage = typeof smsMessages.$inferSelect
export type NewSmsMessage = typeof smsMessages.$inferInsert

export type Merchant = typeof merchants.$inferSelect
export type NewMerchant = typeof merchants.$inferInsert

export type Category = typeof categories.$inferSelect
export type NewCategory = typeof categories.$inferInsert

export type MerchantAlias = typeof merchantAliases.$inferSelect
export type NewMerchantAlias = typeof merchantAliases.$inferInsert

export type MerchantAliasRejection = typeof merchantAliasRejections.$inferSelect
export type NewMerchantAliasRejection = typeof merchantAliasRejections.$inferInsert

export type MerchantCategoryGroup = typeof merchantCategoryGroups.$inferSelect
export type NewMerchantCategoryGroup = typeof merchantCategoryGroups.$inferInsert

export type Transaction = typeof transactions.$inferSelect
export type NewTransaction = typeof transactions.$inferInsert

export type Screenshot = typeof screenshots.$inferSelect
export type NewScreenshot = typeof screenshots.$inferInsert

export type Receipt = typeof receipts.$inferSelect
export type NewReceipt = typeof receipts.$inferInsert

export type StatementImport = typeof statementImports.$inferSelect
export type NewStatementImport = typeof statementImports.$inferInsert

export type Pattern = typeof patterns.$inferSelect
export type NewPattern = typeof patterns.$inferInsert

export type PatternSmsGroup = typeof patternSmsGroup.$inferSelect
export type NewPatternSmsGroup = typeof patternSmsGroup.$inferInsert
