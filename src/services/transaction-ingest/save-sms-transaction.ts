import {
  categories,
  merchantAliases,
  merchantCategoryGroups,
  merchants,
  TRANSACTION_SOURCE,
  transactions,
  type Transaction,
  type TransactionSource,
  type TransactionType,
} from '@/db/schema'
import type { AppDb } from '@/services/database/app-db'
import {
  deleteUnusedCategory,
  findCategoryByName,
  getOrCreateCategoryIdByName,
} from '@/services/database/category-names-repository'
import { ensureMerchantCategoryGroup } from '@/services/database/merchant-category-groups-repository'
import { deleteUnusedMerchant } from '@/services/database/merchants-repository'
import { forgetScanLinks, returnLinkedSms } from '@/services/database/scan-links-repository'
import { insertTransaction } from '@/services/database/transactions-repository'
import type { InsertTransactionInput } from '@/types/expense'
import { merchantLookupKey } from '@/utils/merchant/merchant-lookup-key'
import { bankFromSender } from '@/utils/sms/bank-from-sender'
import { extractAccountHint } from '@/utils/transaction-identity/extract-account-hint'
import type { DuplicateConfidence, TransactionFill } from '@/utils/transaction-identity/reconcile-transactions'
import { referenceFromRow } from '@/utils/transaction-identity/reference-from-row'
import { eq } from 'drizzle-orm'
import { planIngest, type IngestRow } from './ingest-transactions'
import { resolveMerchants } from './resolve-merchants'

/** A spend or a payment read from an SMS. */
export interface SmsTransaction {
  /** The SMS's sms_messages row. */
  smsId: number
  /** When the SMS arrived. */
  occurredAt: Date
  /** Plain text: the bank, the account and the reference are read from these. */
  sender: string
  body: string
  amount: number
  type: TransactionType
  currency?: string
  /** As read from the message. Blank or "Unknown" when it names none: the transaction then has no merchant. */
  merchantName: string
  description?: string
}

export interface SmsSaveInput extends SmsTransaction {
  /** The merchant the user said the name is, when it is not one of its names yet. */
  sameAsMerchantId?: number
  /** The category shown when the user confirmed the SMS. */
  categoryName: string
  /** The user chose that category for this SMS. One they left as it was shown does not replace a recorded one. */
  isCategoryPicked: boolean
}

/** The existing transaction an SMS is, or may be. */
export interface SmsSaveMatch {
  existingId: number
  confidence: DuplicateConfidence
  amount: number
  occurredAt: Date
  source: TransactionSource
  merchantName: string | null
  /** Null when it has none. */
  categoryName: string | null
  /** The user deleted it: linked, the SMS shows nowhere. */
  isDeleted: boolean
}

/** What saving an SMS would do, worked out without writing anything. */
export interface SmsSavePlan {
  input: SmsSaveInput
  /** Null when the SMS is a new transaction. */
  match: SmsSaveMatch | null
  /** Ask the user whether `match` is the same transaction; it is unless they say otherwise. */
  needsReview: boolean
  /** @internal Blank fields the SMS fills on the matched row. */
  fill: TransactionFill
}

export interface SmsSaveAnswer {
  /** The user says the matched row is a different transaction: insert the SMS as its own row. */
  separate?: boolean
}

export interface SmsSaveResult {
  /** `inserted`: a new row. `linked`: the SMS was recorded on the matched row. */
  kind: 'inserted' | 'linked'
  transactionId: number
  /** The matched row was deleted, and stays that. */
  isDeleted: boolean
  merchantId: number | null
  /** Null only for a deleted row that had none. */
  categoryId: number | null
  /** What undoSmsSave needs. */
  undo: SmsSaveUndo
}

export interface SmsSaveUndo {
  transactionId: number
  /** The matched row as it was; null when the save inserted the row. */
  before: Omit<Transaction, 'id'> | null
  /** The link between the merchant and the category, when the save made it. */
  merchantCategoryId: number | null
  /** The merchant, its new name (an alias) and the category, each when the save made it. */
  createdMerchantId: number | null
  addedAliasKey: string | null
  createdCategoryId: number | null
}

const NOTHING_MADE = {
  merchantCategoryId: null,
  createdMerchantId: null,
  addedAliasKey: null,
  createdCategoryId: null,
} satisfies Partial<SmsSaveUndo>

export type SmsSaveCommit = ({ status: 'committed' } & SmsSaveResult) | { status: 'stale' }

/** What the user said about the match they were shown. */
export interface SameExpenseAnswer {
  match: SmsSaveMatch
  isSame: boolean
}

/** A save that is done, or the match to ask the user about first: nothing is written then. */
export type SmsSaveOutcome = ({ status: 'saved' } & SmsSaveResult) | { status: 'ask'; match: SmsSaveMatch }

// A plan goes stale only when the ledger changes between planning and writing.
const MAX_ATTEMPTS = 3

/**
 * Decide whether an SMS the user confirmed is a new transaction or one already in the
 * ledger (from a statement, another SMS, or this same SMS saved before), without writing.
 *
 * The reconciler decides, as for a statement import, with one more rule: a match without a
 * shared reference against a row another SMS already brought is always asked about, since
 * two SMS for the same amount on the same day are as likely two purchases as one.
 *
 * An expense the user deleted counts only when no other one matches. Such a match is always
 * asked about: linked to it, the spend would show nowhere, and nothing would say so. The
 * other way round, an expense deleted and typed again would hide behind the deleted one, and
 * adding the SMS as new would count the payment twice.
 */
export async function planSmsSave(db: AppDb, input: SmsSaveInput): Promise<SmsSavePlan> {
  const batch = { source: TRANSACTION_SOURCE.Sms, rows: [toIngestRow(input)] }
  const [planned] = (await planIngest(db, batch, { deletedLast: true })).rows
  if (planned.kind === 'insert') return { input, match: null, needsReview: false, fill: {} }

  const [existing] = await db
    .select({
      amount: transactions.amount,
      occurredAt: transactions.occurredAt,
      createdAt: transactions.createdAt,
      source: transactions.source,
      sourceId: transactions.sourceId,
      smsId: transactions.smsId,
      merchantName: merchants.name,
      categoryName: categories.name,
      deletedAt: transactions.deletedAt,
    })
    .from(transactions)
    .leftJoin(merchants, eq(transactions.merchantId, merchants.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(eq(transactions.id, planned.existingId))

  const linkedSmsId = existing.smsId ?? (existing.source === TRANSACTION_SOURCE.Sms ? existing.sourceId : null)
  const isThisSms = linkedSmsId === input.smsId
  const isOtherSms = linkedSmsId !== null && !isThisSms
  const isDeleted = existing.deletedAt !== null

  return {
    input,
    match: {
      existingId: planned.existingId,
      confidence: planned.confidence,
      amount: existing.amount,
      occurredAt: existing.occurredAt ?? existing.createdAt,
      source: existing.source,
      merchantName: merchantLookupKey(existing.merchantName ?? '') ? existing.merchantName : null,
      categoryName: existing.categoryName,
      isDeleted,
    },
    needsReview: isDeleted || (!isThisSms && (planned.needsReview || (isOtherSms && planned.confidence !== 'ref'))),
    fill: planned.fill,
  }
}

/**
 * Write a plan. A new transaction is inserted with source `sms`. A matched one is updated
 * instead: the SMS is linked to it, and its blank account, bank and reference are filled.
 * It keeps its merchant and category: the SMS gives it a merchant only when it has none, and
 * a category when it has none or the user picked one. A soft-deleted match stays deleted, and
 * keeps both: the SMS is only linked to it.
 *
 * The merchant is found or created as for any source (resolveMerchants), so its name in the
 * SMS becomes one of its names. Rose files the merchant's next spends under the category only
 * when the user picked it, as for a typed expense.
 *
 * The plan is made again first; when it changed, nothing is written and `stale` is returned.
 */
export async function commitSmsSave(db: AppDb, plan: SmsSavePlan, answer: SmsSaveAnswer = {}): Promise<SmsSaveCommit> {
  if (answer.separate && !plan.needsReview) {
    throw new Error('commitSmsSave: only a match marked for review can be separated')
  }
  const { input } = plan

  return db.transaction(async (tx): Promise<SmsSaveCommit> => {
    const fresh = await planSmsSave(tx, input)
    if (!samePlan(fresh, plan)) return { status: 'stale' }

    const linked = answer.separate ? null : fresh.match
    const [existing] = linked
      ? await tx.select().from(transactions).where(eq(transactions.id, linked.existingId))
      : [undefined]
    if (existing && linked?.isDeleted) {
      const { id: transactionId, ...before } = existing
      await tx
        .update(transactions)
        .set({ ...fresh.fill, smsId: before.smsId ?? input.smsId, updatedAt: new Date() })
        .where(eq(transactions.id, transactionId))
      const { merchantId, categoryId } = before
      return {
        status: 'committed',
        kind: 'linked',
        isDeleted: true,
        transactionId,
        merchantId,
        categoryId,
        undo: { transactionId, before, ...NOTHING_MADE },
      }
    }

    // A match shown without a merchant's name has none: the shared "Unknown" of older versions is not one.
    const keptMerchantId = linked?.merchantName ? existing!.merchantId : null
    const keptCategoryId = input.isCategoryPicked ? null : (existing?.categoryId ?? null)

    const named =
      keptMerchantId === null || input.sameAsMerchantId !== undefined ? await resolveMerchant(tx, input) : undefined
    const merchantId = keptMerchantId ?? named?.merchantId ?? null
    const category = keptCategoryId === null ? await findCategoryByName(tx, input.categoryName) : null
    const categoryId = keptCategoryId ?? category?.id ?? (await getOrCreateCategoryIdByName(tx, input.categoryName))
    const undo = {
      merchantCategoryId:
        input.isCategoryPicked && merchantId !== null
          ? await ensureMerchantCategoryGroup(tx, merchantId, categoryId)
          : null,
      createdMerchantId: named?.created ? named.merchantId : null,
      addedAliasKey: named?.aliasAdded ? merchantLookupKey(input.merchantName) : null,
      createdCategoryId: keptCategoryId === null && !category ? categoryId : null,
    }

    if (existing) {
      const { id: transactionId, ...before } = existing
      await tx
        .update(transactions)
        .set({
          ...fresh.fill,
          smsId: before.smsId ?? input.smsId,
          merchantId,
          categoryId,
          updatedAt: new Date(),
        })
        .where(eq(transactions.id, transactionId))
      return {
        status: 'committed',
        kind: 'linked',
        isDeleted: false,
        transactionId,
        merchantId,
        categoryId,
        undo: { ...undo, transactionId, before },
      }
    }

    const transactionId = await insertTransaction(tx, smsRow(input, { categoryId, merchantId }))
    return {
      status: 'committed',
      kind: 'inserted',
      isDeleted: false,
      transactionId,
      merchantId,
      categoryId,
      undo: { ...undo, transactionId, before: null },
    }
  })
}

/**
 * Takes a save back, right after it. A row it inserted is deleted for good, not soft-deleted: saving the SMS again
 * would link it to the deleted row, and the expense would never show. A row it updated gets its old values back. What
 * the save made for it (the merchant, its name, the category) goes too, unless something else uses it by now.
 */
export async function undoSmsSave(db: AppDb, undo: SmsSaveUndo): Promise<void> {
  const { transactionId, before, merchantCategoryId, createdMerchantId, addedAliasKey, createdCategoryId } = undo
  await db.transaction(async (tx) => {
    const isThisRow = eq(transactions.id, transactionId)
    if (before) {
      const { merchantId, ...values } = before
      const [merchant] =
        merchantId === null ? [] : await tx.select().from(merchants).where(eq(merchants.id, merchantId))
      // Combined with another one meanwhile, its merchant is gone: the row stays with the one that is left.
      const isGone = merchantId !== null && !merchant
      await tx
        .update(transactions)
        .set(isGone ? values : before)
        .where(isThisRow)
    } else {
      // A scan since may have linked another message of this payment: it waits again too.
      const linkedSmsIds = await returnLinkedSms(
        tx,
        tx.select({ id: transactions.id }).from(transactions).where(isThisRow)
      )
      await tx.delete(transactions).where(isThisRow)
      await forgetScanLinks(tx, linkedSmsIds)
    }

    // Otherwise the merchant's next message would suggest the category the user took back.
    if (merchantCategoryId !== null) {
      await tx.delete(merchantCategoryGroups).where(eq(merchantCategoryGroups.id, merchantCategoryId))
    }
    if (addedAliasKey !== null) await tx.delete(merchantAliases).where(eq(merchantAliases.aliasKey, addedAliasKey))
    if (createdMerchantId !== null) await deleteUnusedMerchant(tx, createdMerchantId)
    if (createdCategoryId !== null) await deleteUnusedCategory(tx, createdCategoryId)
  })
}

/**
 * Plan and commit. When the plan needs the user, it writes nothing and gives the match to ask about: call it again with
 * the answer. An answer about another match, because the ledger has changed since, counts for nothing.
 */
export async function saveSmsTransaction(
  db: AppDb,
  input: SmsSaveInput,
  answer?: SameExpenseAnswer
): Promise<SmsSaveOutcome> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const plan = await planSmsSave(db, input)
    const isAsked = plan.needsReview && plan.match !== null
    if (isAsked && !(answer && isSameMatch(answer.match, plan.match))) return { status: 'ask', match: plan.match! }
    const result = await commitSmsSave(db, plan, { separate: isAsked && !answer?.isSame })
    if (result.status === 'committed') return { ...result, status: 'saved' }
  }
  throw new Error('saveSmsTransaction: transactions kept changing while saving; try again')
}

async function resolveMerchant(db: AppDb, { merchantName, sameAsMerchantId }: SmsSaveInput) {
  const key = merchantLookupKey(merchantName)
  if (!key) return undefined
  const merchants = await resolveMerchants(db, [key], {
    names: new Map([[key, merchantName.trim()]]),
    confirmed: sameAsMerchantId === undefined ? undefined : new Map([[key, sameAsMerchantId]]),
  })
  return merchants.get(key)
}

/** The transaction an SMS becomes. */
export function smsRow(
  sms: SmsTransaction,
  filed: Pick<InsertTransactionInput, 'merchantId' | 'categoryId'>
): InsertTransactionInput {
  const { ref, account, bank } = toIngestRow(sms)
  return {
    ...filed,
    smsId: sms.smsId,
    amount: sms.amount,
    currency: sms.currency ?? 'INR',
    type: sms.type,
    description: sms.description,
    occurredAt: sms.occurredAt,
    source: TRANSACTION_SOURCE.Sms,
    sourceId: sms.smsId,
    bank,
    account,
    refNumber: ref,
  }
}

export function toIngestRow(
  input: SmsTransaction
): IngestRow & { ref: string | null; account: string | null; bank: string | null } {
  return {
    amount: input.amount,
    type: input.type,
    occurredAt: input.occurredAt,
    narration: input.body,
    ref: referenceFromRow(null, input.body) ?? null,
    merchantName: input.merchantName,
    account: extractAccountHint(input.body) ?? null,
    bank: bankFromSender(input.sender) ?? null,
  }
}

function samePlan(a: SmsSavePlan, b: SmsSavePlan): boolean {
  return a.needsReview === b.needsReview && isSameMatch(a.match, b.match)
}

function isSameMatch(a: SmsSaveMatch | null, b: SmsSaveMatch | null): boolean {
  if (!a || !b) return a === b
  return a.existingId === b.existingId && a.confidence === b.confidence && a.isDeleted === b.isDeleted
}
