import {
  merchantAliases,
  merchantAliasRejections,
  merchantCategoryGroups,
  merchants,
  screenshots,
  TRANSACTION_SOURCE,
  TRANSACTION_TYPE,
  transactions,
  type NewTransaction,
  type Transaction,
} from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import { freeLinkedSms, readScanLinksTo } from '@/services/database/scan-links-repository'
import { insertScreenshot } from '@/services/database/screenshots-repository'
import { deleteScreenshotFile } from '@/services/screenshots/screenshot-files'
import { findUnreadableFile, withStoredScreenshot, type NewKeptScreenshot } from '@/services/screenshots/screenshots'
import { prepareRow } from '@/services/transaction-ingest/ingest-transactions'
import type { FoundMerchant } from '@/services/transaction-ingest/known-merchants'
import { findMerchants } from '@/services/transaction-ingest/resolve-merchants'
import type { RecordedPayment, SharedPayment } from '@/types/shared-payment'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { fillFrom } from '@/utils/transaction-identity/reconcile-transactions'
import { and, eq, isNull, notExists, sql, type SQL } from 'drizzle-orm'
import { findRecorded, isSameRecorded, sharedPaymentRow } from './find-recorded'

// Saving what a shared screenshot shows. The expense, what belongs to it and its screenshot are written together or not
// at all, also when the app is killed: every write is made before the first await of the transaction, because Expo's
// driver commits when its callback returns (see insertSmsTransactions). So everything is looked up before it, and a
// merchant made in it is named by its alias in the later writes.

/** Where a payment is filed. */
export interface Filed {
  /** The merchant Rose is sure of. Left out, the name is looked up among all names there are, or makes a merchant. */
  merchantId?: number
  /** Null is Uncategorized. */
  categoryId: number | null
  /** The user picked the category, so Rose suggests it for the merchant from now on. */
  isCategoryPicked: boolean
}

/** The receipt's name, which the user had Rose remember for the merchant (rememberName). */
export interface RememberedName {
  aliasId: number
  merchantId: number
}

/** What a save did, for undoSharedPayment. */
export interface SavedSharedPayment {
  transactionId: number
  /** What it changed of an expense that was there, as it was. Null for a new expense. */
  before: Partial<Transaction> | null
  /** What it made, each null when it was there. */
  merchantCategoryId: number | null
  createdMerchantId: number | null
  addedAliasKey: string | null
  /** Null until the user says yes to it, after the save. */
  rememberedName: RememberedName | null
}

export type SharedPaymentSave = SavedSharedPayment | 'changed' | 'stopped'

export interface SaveOptions {
  /** Asked right before the writes. False leaves everything as it is: the user has gone. */
  isWanted?: () => boolean
}

/**
 * Adds a shared payment as a new expense, with its screenshot. `answered`: the recorded expense that the user said it is
 * not. It writes nothing and gives `changed` when another one may be it by now.
 */
export function addSharedPayment(
  db: AppDb,
  payment: SharedPayment,
  filed: Filed,
  shot: NewKeptScreenshot,
  answered: RecordedPayment | null,
  options: SaveOptions = {}
): Promise<SharedPaymentSave> {
  return save(db, shot, options, async (stored) => {
    const recorded = await findRecorded(db, payment)
    if (recorded && !isSameRecorded(recorded, answered)) return 'changed'
    const { row, refNumber } = prepareRow(sharedPaymentRow(payment))
    const merchant = await lookUpMerchant(db, payment.merchantName, filed)

    return async () =>
      db.transaction((tx) => {
        const made = writeMerchant(tx, merchant, filed)
        const added = tx
          .insert(transactions)
          .values({
            amount: row.amount,
            currency: 'INR',
            type: TRANSACTION_TYPE.Debit,
            merchantId: merchant.id,
            categoryId: filed.categoryId,
            occurredAt: row.occurredAt,
            source: TRANSACTION_SOURCE.Screenshot,
            bank: row.bank,
            account: row.account,
            refNumber: refNumber ?? null,
          } as NewTransaction)
          .returning({ id: transactions.id })
          .all()
        const isKept = insertScreenshot(tx, sql`last_insert_rowid()`, stored)
        return settled(made, added, isKept, null)
      })
  })
}

/**
 * Gives a recorded expense the screenshot of its payment, and fills what is blank in it: the reference, the bank and the
 * account. Its merchant and category stay. One that the user said is the same (`filed`) also gets the merchant and the
 * category when it has none, and the category when they picked one, as commitSmsSave does.
 */
export function joinSharedPayment(
  db: AppDb,
  payment: SharedPayment,
  recorded: RecordedPayment,
  filed: Filed | null,
  shot: NewKeptScreenshot,
  options: SaveOptions = {}
): Promise<SharedPaymentSave> {
  if (recorded.isDeleted || recorded.hasScreenshot) throw new Error('joinSharedPayment: nothing can join this one')
  const { id } = recorded
  let unreadable: string | null = null

  return save(
    db,
    shot,
    options,
    async (stored) => {
      if (!isSameRecorded(await findRecorded(db, payment), recorded)) return 'changed'
      unreadable = await findUnreadableFile(db, id)
      const [existing] = await db.select().from(transactions).where(eq(transactions.id, id))
      const getsMerchant = filed !== null && recorded.merchantName === null
      const getsCategory = filed !== null && (filed.isCategoryPicked || existing.categoryId === null)
      const merchant: LookedUpMerchant = getsMerchant
        ? await lookUpMerchant(db, payment.merchantName, filed)
        : { id: existing.merchantId, isLinked: await isLinked(db, existing.merchantId, filed?.categoryId ?? null) }
      const changes = {
        ...fillFrom(prepareRow(sharedPaymentRow(payment)), { ...existing, date: '' }),
        ...(getsMerchant && merchant.id !== null && { merchantId: merchant.id }),
        ...(getsCategory && { categoryId: filed.categoryId }),
        updatedAt: new Date(),
      }
      const before = Object.fromEntries(
        Object.keys(changes).map((key) => [key, existing[key as keyof typeof existing]])
      ) as Partial<Transaction>

      return async () =>
        db.transaction((tx) => {
          const made = filed ? writeMerchant(tx, merchant, filed) : NOTHING_MADE
          const updated = tx
            .update(transactions)
            .set(changes as Partial<NewTransaction>)
            .where(eq(transactions.id, id))
            .returning({ id: transactions.id })
            .all()
          const isKept = insertScreenshot(tx, id, stored, unreadable)
          return settled(made, updated, isKept, before)
        })
    },
    () => {
      if (unreadable) deleteScreenshotFile(unreadable)
    }
  )
}

/**
 * Takes a save back: the new expense goes for good, or the expense that was there gets its old values, and the screenshot
 * goes. So does what the save made for it, unless something else uses it by now. A message that a scan linked to the new
 * expense meanwhile waits for review again, or the payment would be nowhere. A name that was remembered goes without a
 * rejection: the user takes the expense back, and has not said that the name is wrong.
 */
export async function undoSharedPayment(db: AppDb, saved: SavedSharedPayment): Promise<void> {
  const { transactionId, before, merchantCategoryId, createdMerchantId, addedAliasKey, rememberedName } = saved
  const isThisRow = eq(transactions.id, transactionId)
  const linkedSmsIds = before ? [] : await readScanLinksTo(db, [transactionId])
  const [shots] = await db.transaction((tx) => {
    const writes: Promise<unknown>[] = []
    const shot = tx
      .delete(screenshots)
      .where(eq(screenshots.transactionId, transactionId))
      .returning({ file: screenshots.file })
      .all()
    const write = (made: unknown) => writes.push(Promise.resolve(made))
    write(
      before
        ? tx.update(transactions).set(before).where(isThisRow).run()
        : tx.delete(transactions).where(isThisRow).run()
    )
    for (const freed of freeLinkedSms(tx, linkedSmsIds)) write(freed)
    if (merchantCategoryId !== null) {
      write(tx.delete(merchantCategoryGroups).where(eq(merchantCategoryGroups.id, merchantCategoryId)).run())
    }
    if (addedAliasKey !== null) {
      write(tx.delete(merchantAliases).where(eq(merchantAliases.aliasKey, addedAliasKey)).run())
    }
    if (rememberedName !== null) {
      const { aliasId, merchantId } = rememberedName
      // Not when it was combined into another merchant meanwhile: it is that one's now.
      const isIt = and(eq(merchantAliases.id, aliasId), eq(merchantAliases.merchantId, merchantId))
      write(tx.delete(merchantAliases).where(isIt).run())
    }
    if (createdMerchantId !== null) {
      const uses = [transactions, merchantCategoryGroups, merchantAliases, merchantAliasRejections].map((table) =>
        notExists(tx.select({ id: table.id }).from(table).where(eq(table.merchantId, merchants.id)))
      )
      const isUntouched = and(isNull(merchants.chosenCategoryId), eq(merchants.alwaysAsk, false))
      write(
        tx
          .delete(merchants)
          .where(and(eq(merchants.id, createdMerchantId), isUntouched, ...uses))
          .run()
      )
    }
    return Promise.all([Promise.resolve(shot), ...writes])
  })
  // After its row: cut short in between, the next start finds a file without one.
  for (const { file } of shots as { file: string }[]) deleteScreenshotFile(file)
}

/**
 * Puts an expense that was just added under another category. When the user had picked one for it, what Rose remembers for
 * the merchant follows. Nothing else is made, so undoSharedPayment still takes everything back.
 */
export async function changeSavedCategory(
  db: AppDb,
  { transactionId, merchantCategoryId }: SavedSharedPayment,
  categoryId: number
): Promise<void> {
  await db.transaction((tx) =>
    Promise.all([
      tx
        .update(transactions)
        .set({ categoryId, updatedAt: new Date() })
        .where(eq(transactions.id, transactionId))
        .run(),
      merchantCategoryId === null
        ? null
        : tx
            .update(merchantCategoryGroups)
            .set({ categoryId })
            .where(eq(merchantCategoryGroups.id, merchantCategoryId))
            .run(),
    ])
  )
}

type Stored = Parameters<Parameters<typeof withStoredScreenshot>[1]>[0]

/** Stores the image, has `prepare` look everything up, and then makes the writes it gives, unless they are not wanted. */
async function save(
  db: AppDb,
  shot: NewKeptScreenshot,
  { isWanted = () => true }: SaveOptions,
  prepare: (stored: Stored) => Promise<'changed' | (() => Promise<SavedSharedPayment>)>,
  onSaved?: () => void
): Promise<SharedPaymentSave> {
  let result: SharedPaymentSave = 'stopped'
  if (!isWanted()) return result
  await withStoredScreenshot(shot, async (stored) => {
    const write = await prepare(stored)
    if (write === 'changed') {
      result = write
      return false
    }
    if (!isWanted()) return false
    result = await write()
    return true
  })
  if (typeof result === 'object') onSaved?.()
  return result
}

interface LookedUpMerchant {
  /** Of one that is made in the transaction: found by its alias there. */
  id: number | SQL<number> | null
  /** Under this key the name is not among Rose's names yet. */
  newKey?: string
  /** Set for a merchant that has to be made. */
  newName?: string
  /** Rose suggests the category for it already. */
  isLinked: boolean
}

async function lookUpMerchant(db: AppDb, typed: string, filed: Filed): Promise<LookedUpMerchant> {
  const { merchantId, categoryId } = filed
  if (merchantId !== undefined) return { id: merchantId, isLinked: await isLinked(db, merchantId, categoryId) }
  const key = merchantLookupKey(typed)
  if (!key) return { id: null, isLinked: false }
  const found: FoundMerchant | undefined = (await findMerchants(db, [key])).get(key)
  if (!found) {
    const id = sql<number>`(select ${merchantAliases.merchantId} from ${merchantAliases} where ${merchantAliases.aliasKey} = ${key})`
    return { id, newKey: key, newName: typed.trim(), isLinked: false }
  }
  return {
    id: found.merchantId,
    newKey: found.byName ? key : undefined,
    isLinked: await isLinked(db, found.merchantId, categoryId),
  }
}

async function isLinked(db: AppDb, merchantId: number | null, categoryId: number | null): Promise<boolean> {
  if (merchantId === null || categoryId === null) return false
  const [link] = await db
    .select({ id: merchantCategoryGroups.id })
    .from(merchantCategoryGroups)
    .where(and(eq(merchantCategoryGroups.merchantId, merchantId), eq(merchantCategoryGroups.categoryId, categoryId)))
  return link !== undefined
}

/** The writes that are under way: Expo's driver has made them already. */
interface Made {
  merchants: PromiseLike<{ id: number }[]> | { id: number }[]
  links: PromiseLike<{ id: number }[]> | { id: number }[]
  aliasKey: string | null
  alias?: unknown
}

const NOTHING_MADE: Made = { merchants: [], links: [], aliasKey: null }

/** Makes the merchant with its name, or gives it this name too, and remembers a picked category for it. */
function writeMerchant(tx: AppDb, { id, newKey, newName, isLinked }: LookedUpMerchant, filed: Filed): Made {
  const made: Made = { ...NOTHING_MADE, aliasKey: newKey ?? null }
  if (newName !== undefined) {
    made.merchants = tx.insert(merchants).values({ name: newName }).returning({ id: merchants.id }).all()
  }
  if (newKey !== undefined) {
    const merchantId = newName === undefined ? id : sql`last_insert_rowid()`
    made.alias = tx
      .insert(merchantAliases)
      .values({ aliasKey: newKey, merchantId } as typeof merchantAliases.$inferInsert)
      .run()
  }
  if (filed.isCategoryPicked && filed.categoryId !== null && id !== null && !isLinked) {
    made.links = tx
      .insert(merchantCategoryGroups)
      .values({ merchantId: id, categoryId: filed.categoryId } as typeof merchantCategoryGroups.$inferInsert)
      .returning({ id: merchantCategoryGroups.id })
      .all()
  }
  return made
}

async function settled(
  made: Made,
  rows: PromiseLike<{ id: number }[]> | { id: number }[],
  isKept: Promise<boolean>,
  before: Partial<Transaction> | null
): Promise<SavedSharedPayment> {
  const [createdMerchants, links, [row], kept] = await Promise.all([
    made.merchants,
    made.links,
    rows,
    isKept,
    made.alias,
  ])
  // Cannot be: a new row has none, and another one was looked at right before.
  if (!row || !kept) throw new Error('The screenshot was not kept with its expense')
  return {
    transactionId: row.id,
    before,
    merchantCategoryId: links[0]?.id ?? null,
    createdMerchantId: createdMerchants[0]?.id ?? null,
    addedAliasKey: made.aliasKey,
    rememberedName: null,
  }
}
