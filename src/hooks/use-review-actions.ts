import { SMS_MATCH_STATUS, TRANSACTION_TYPE } from '@/db/schema'
import { getDrizzleDb } from '@/services/database/db'
import { forgetMerchantAliasRejections, rejectMerchantAlias } from '@/services/database/merchant-aliases-repository'
import {
  findExpenseToAskAbout,
  saveExpense,
  undoSaveExpense,
  type SaveExpense,
  type SavedExpense,
} from '@/services/database/save-expense'
import { updateSmsMatchStatusByIds } from '@/services/database/sms-messages-repository'
import { takeBackSpends } from '@/services/database/transactions-repository'
import { removeFilesOfGone } from '@/services/kept-files/kept-files'
import { addMoreSpends, findMoreSpends, type AddedSpend, type MoreSpends } from '@/services/sms-parsing/more-spends'
import { settleFormats } from '@/services/sms-parsing/self-approval'
import { withSureSpends, type QueuedSpend } from '@/services/sms-parsing/review-queue'
import type { SameExpenseAnswer, SmsSaveMatch } from '@/services/transaction-ingest/save-sms-transaction'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { formatCount } from '@/utils/expense/more-spends-text'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { invalidateFormatLists } from './use-message-formats'
import { ALL_CATEGORIES_QUERY_KEY } from './use-categories'
import { CATEGORY_USAGE_QUERY_KEY } from './use-category-usage'
import { KNOWN_MERCHANTS_QUERY_KEY } from './use-known-merchants'
import { SKIPPED_SPENDS_QUERY_KEY } from './use-skipped-spends'
import { SMS_TRANSACTIONS_QUERY_KEY } from './use-sms-transactions'

const QUEUE = [SMS_TRANSACTIONS_QUERY_KEY]

interface Reviewed {
  /** What it took out of the queue: one spend, or all those of an offer. */
  spends: QueuedSpend[]
  /** Where the one was in the queue. */
  index?: number
  /** Something was added, not skipped. */
  isAdded: boolean
  /** What it did, where the card that comes next does not show it. */
  told?: string
  takeBack: () => Promise<void>
}

/** More waiting spends of the merchant the user added one of, which Rose is now sure about. */
export interface MoreOffer {
  /** The spend the user added. */
  after: QueuedSpend
  added: AddedSpend
  /** The merchant, and every other one with its name. */
  merchantIds: number[]
  /** Null while fewer than two are left of it. */
  more: MoreSpends | null
}

/** What the card showed when the user added it. */
export interface AddChoice {
  categoryName: string
  /** The user chose the category on this card. */
  isCategoryPicked: boolean
  /** The merchant the user said it is. */
  sameAsMerchantId?: number
}

/** A spend to add that may be recorded already: the user says whether it is. */
export interface OpenQuestion {
  txn: QueuedSpend
  choice: AddChoice
  match: SmsSaveMatch
}

const ADD_FAILED = 'Couldn’t add the expense'

function toSave(txn: QueuedSpend, choice: AddChoice): SaveExpense {
  return {
    smsId: txn.smsId,
    smsDate: txn.date,
    smsSender: txn.sender,
    smsBody: txn.body,
    merchantName: txn.merchantRaw,
    ...choice,
    patternId: txn.patternId,
    amount: txn.amount,
    currency: 'INR',
    type: TRANSACTION_TYPE.Debit,
  }
}

/** `added`: a new expense. `recorded`: the one that was there. `stays-deleted`: that one, which the user deleted. */
export type AddOutcome = 'added' | 'recorded' | 'stays-deleted'

/** What the user is told of an Add that made no new expense. */
export const NOT_NEW: Record<Exclude<AddOutcome, 'added'>, string> = {
  recorded: 'Already recorded',
  'stays-deleted': 'It stays deleted',
}

function partition<T>(items: readonly T[], test: (item: T) => boolean): [T[], T[]] {
  return [items.filter(test), items.filter((item) => !test(item))]
}

/** The queue with these spends where their dates put them. */
function putBack(queue: QueuedSpend[], spends: readonly QueuedSpend[]): QueuedSpend[] {
  const all = [...queue]
  for (const spend of spends) {
    const next = all.findIndex(({ date, smsId }) => date < spend.date || (date === spend.date && smsId < spend.smsId))
    all.splice(next === -1 ? all.length : next, 0, spend)
  }
  return all
}

/**
 * Add, Skip and Undo for the SMS review queue, and the offer to add more spends of a merchant. Each resolves to whether
 * it was done: one that fails says so in a toast, and one called while another runs does nothing. Undo takes back the
 * last one only.
 */
export function useReviewActions() {
  const queryClient = useQueryClient()
  const isBusy = useRef(false)
  // A ref, because the Undo of a toast calls the undo() of an earlier render.
  const last = useRef<Reviewed | null>(null)
  const [undoable, setUndoable] = useState<Reviewed | null>(null)
  const [question, setQuestion] = useState<OpenQuestion | null>(null)
  // The offers the user has not answered, the newest first. A ref beside the state, as for the last one.
  const [offers, setOffers] = useState<MoreOffer[]>([])
  const openOffers = useRef<MoreOffer[]>([])
  // Each "No" to "Same as Swiggy?" given here, by the spend it was given on.
  const saidNoOn = useRef(new Map<number, number[]>())
  // The merchants an offer was made for since this screen opened: one each, whatever the answer.
  const offeredFor = useRef(new Set<number>())

  function remember(reviewed: Reviewed | null) {
    last.current = reviewed
    setUndoable(reviewed)
  }

  // The list is changed in the cache, not read again: a refetch would match every message again after every card.
  // One that is under way is cancelled, or its older result would undo the change.
  async function changeQueue(change: (spends: QueuedSpend[]) => QueuedSpend[] | Promise<QueuedSpend[]>) {
    await queryClient.cancelQueries({ queryKey: QUEUE })
    queryClient.setQueryData(QUEUE, await change(queryClient.getQueryData<QueuedSpend[]>(QUEUE) ?? []))
  }

  /** Looks at the formats of these spends again (settleFormats), and has the lists of formats read again when it changed one. */
  async function settleFormatsOf(spends: readonly QueuedSpend[]) {
    const ids = [...new Set(spends.flatMap(({ patternId }) => (patternId === undefined ? [] : patternId)))]
    if (ids.length === 0) return
    if ((await settleFormats(ids)).length > 0) void invalidateFormatLists(queryClient)
  }

  function showOffers(next: MoreOffer[]) {
    openOffers.current = next
    setOffers(next)
  }

  /** These offers for the spends that wait now, with one for the spend just added if there is more like it. */
  async function offersFor(
    queue: QueuedSpend[],
    open: MoreOffer[],
    after?: QueuedSpend,
    merchantId: number | null = null
  ) {
    const isNew = after && merchantId !== null && !offeredFor.current.has(merchantId)
    const asked = isNew ? [{ merchantId, amount: after.amount }] : []
    if (!isNew && open.length === 0) return []
    try {
      const found = await findMoreSpends(queue, [...asked, ...open.map(({ added }) => added)])
      const next = open.map((offer, index) => ({ ...offer, more: found[asked.length + index] }))
      const more = isNew ? found[0] : null
      if (!isNew || !more) return next
      const merchantIds = more.spends[0].sure.namesakeIds
      for (const id of merchantIds) offeredFor.current.add(id)
      return [{ after, added: asked[0], merchantIds, more }, ...next]
    } catch (error) {
      // An offer only suggests: the spends can be added one by one.
      console.warn('Finding more spends to add failed', error)
      return []
    }
  }

  async function takeOut(txn: QueuedSpend, saved?: SavedExpense, told?: string) {
    const index = queryClient.getQueryData<QueuedSpend[]>(QUEUE)?.findIndex(({ smsId }) => smsId === txn.smsId) ?? 0
    remember({
      spends: [txn],
      index: Math.max(index, 0),
      isAdded: saved !== undefined,
      told,
      takeBack: () =>
        saved ? undoSaveExpense(saved) : updateSmsMatchStatusByIds([txn.smsId], SMS_MATCH_STATUS.Unmatched),
    })
    // Three Adds that Rose read right approve the format, before the offers are looked up: the third Add can bring "9
    // more from Swiggy" at once (#282).
    if (saved) await settleFormatsOf([txn])
    await changeQueue(async (spends) => {
      const others = spends.filter(({ smsId }) => smsId !== txn.smsId)
      // Rose learns from what was added, before the next card shows.
      const next = saved ? await withSureSpends(others) : others
      // Before the queue changes, so that an offer is there before the next card.
      const learned = saved && !saved.isDeleted ? saved.merchantId : null
      showOffers(await offersFor(next, openOffers.current, txn, learned))
      return next
    })
  }

  /** Changed in the cache too, for the same reason: it is the count of the link to them. */
  async function changeSkipped(change: (spends: QueuedSpend[]) => QueuedSpend[]) {
    const queryKey = [SKIPPED_SPENDS_QUERY_KEY]
    const isRead = queryClient.getQueryState(queryKey)?.fetchStatus === 'idle'
    // A read that is under way may miss the change, or have it already.
    if (!isRead) return queryClient.invalidateQueries({ queryKey })
    queryClient.setQueryData<QueuedSpend[]>(queryKey, (spends) => spends && change(spends))
  }

  function refreshLedger() {
    invalidateExpenseQueries(queryClient)
    queryClient.invalidateQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY })
    queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
  }

  // Before the next card shows: one from the same merchant is filed as this one, and its chips are the categories used
  // last.
  async function refetchSuggestions() {
    await Promise.all([
      queryClient.refetchQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY }),
      queryClient.refetchQueries({ queryKey: CATEGORY_USAGE_QUERY_KEY }),
    ])
  }

  async function run(failure: string, work: () => Promise<void>): Promise<boolean> {
    if (isBusy.current) return false
    isBusy.current = true
    try {
      await work()
      return true
    } catch (error) {
      console.warn(failure, error)
      showToast({ message: failure, tone: 'warning' })
      return false
    } finally {
      isBusy.current = false
    }
  }

  /**
   * Whether the spend can be added without a question, looked up before its card leaves. If not, the question opens.
   * Nothing is written.
   */
  async function canAdd(txn: QueuedSpend, choice: AddChoice): Promise<boolean> {
    let isFree = false
    await run(ADD_FAILED, async () => {
      const match = await findExpenseToAskAbout(toSave(txn, choice))
      if (match) setQuestion({ txn, choice, match })
      isFree = match === null
    })
    return isFree
  }

  /** Resolves to null when it failed, and when the question opens: nothing is saved then. */
  async function add(txn: QueuedSpend, choice: AddChoice, answer?: SameExpenseAnswer): Promise<AddOutcome | null> {
    let outcome: AddOutcome | null = null
    await run(ADD_FAILED, async () => {
      const saved = await saveExpense(toSave(txn, choice), answer)
      if ('question' in saved) {
        setQuestion({ txn, choice, match: saved.question })
        return
      }
      refreshLedger()
      await refetchSuggestions()
      const done: AddOutcome = saved.isDeleted ? 'stays-deleted' : saved.kind === 'linked' ? 'recorded' : 'added'
      await takeOut(txn, saved, done === 'added' ? undefined : NOT_NEW[done])
      setQuestion(null)
      outcome = done
    })
    return outcome
  }

  /** Adds the spend of the open question. The question stays when that fails, to answer again. */
  async function answerQuestion(isSame: boolean): Promise<AddOutcome | null> {
    if (!question) return null
    const { txn, choice, match } = question
    return add(txn, choice, { match, isSame })
  }

  /**
   * Remembers that the name with this key is not the merchant's: not asked again, here or by a statement import. Undo
   * of what then happens to the spend it was said on takes it back.
   */
  function keepApart(txn: QueuedSpend, key: string, merchantId: number): Promise<boolean> {
    return run('Couldn’t save your answer', async () => {
      const id = await rejectMerchantAlias(getDrizzleDb(), key, merchantId)
      if (id !== null) saidNoOn.current.set(txn.smsId, [...(saidNoOn.current.get(txn.smsId) ?? []), id])
      await queryClient.refetchQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY })
    })
  }

  function skip(txn: QueuedSpend): Promise<boolean> {
    return run('Couldn’t skip the message', async () => {
      await updateSmsMatchStatusByIds([txn.smsId], SMS_MATCH_STATUS.Skipped)
      changeSkipped((spends) => putBack(spends, [txn]))
      await takeOut(txn)
    })
  }

  /**
   * Adds the spends of an offer, all or none. Resolves to what was done, "Added 9 from Swiggy", or to null when it
   * failed, and when other spends wait by now than it showed. The offer then stays, as it is now. `leftOut`: see
   * addMoreSpends.
   */
  async function addMore(
    { after, more }: MoreOffer,
    merchant: string,
    leftOut: ReadonlySet<number>
  ): Promise<string | null> {
    let told: string | null = null
    await run('Couldn’t add the expenses', async () => {
      const offer = openOffers.current.find((open) => open.after.smsId === after.smsId)
      if (!more || !offer) return
      const ids = await addMoreSpends(more, offer.added, leftOut)
      if (!ids) {
        await queryClient.refetchQueries({ queryKey: QUEUE })
        const queue = queryClient.getQueryData<QueuedSpend[]>(QUEUE) ?? []
        showOffers(await offersFor(queue, openOffers.current))
        showToast({ message: 'These spends changed, so none were added', tone: 'warning' })
        return
      }
      const done = `Added ${formatCount(ids.length)} from ${merchant}`
      refreshLedger()
      await refetchSuggestions()

      const added = new Set(more.spends.map(({ sms }) => sms.smsId).filter((id) => !leftOut.has(id)))
      const queue = queryClient.getQueryData<QueuedSpend[]>(QUEUE) ?? []
      remember({
        spends: queue.filter(({ smsId }) => added.has(smsId)),
        isAdded: true,
        told: done,
        takeBack: () => takeBackSpends(getDrizzleDb(), ids),
      })
      let others: MoreOffer[] = []
      await changeQueue(async (spends) => {
        const next = await withSureSpends(spends.filter(({ smsId }) => !added.has(smsId)))
        others = await offersFor(
          next,
          openOffers.current.filter((open) => open !== offer)
        )
        return next
      })
      // After the queue, so that none of the spends just added shows as the next card.
      showOffers(others)
      told = done
    })
    return told
  }

  /** The user goes through its spends one by one: they stay where they are. */
  function closeOffer({ after }: MoreOffer) {
    if (!isBusy.current) showOffers(openOffers.current.filter((open) => open.after.smsId !== after.smsId))
  }

  /** `toFront` brings one spend back as the first card; otherwise it goes where it was. Several go by their dates. */
  function undo({ toFront }: { toFront: boolean }): Promise<boolean> {
    return run('Couldn’t undo', async () => {
      const reviewed = last.current
      if (!reviewed) return
      const { spends: back, index = 0, isAdded, takeBack } = reviewed

      // First: when what comes after fails, Undo can be done again, and there is no harm in being asked again.
      const noes = back.flatMap(({ smsId }) => saidNoOn.current.get(smsId) ?? [])
      if (noes.length > 0) await forgetMerchantAliasRejections(getDrizzleDb(), noes)
      await takeBack()
      if (isAdded) await removeFilesOfGone(getDrizzleDb())
      // Undo of the Add that approved a format takes the approval back with it (#282).
      if (isAdded) await settleFormatsOf(back)
      for (const { smsId } of back) saidNoOn.current.delete(smsId)
      if (isAdded) refreshLedger()
      else changeSkipped((spends) => spends.filter(({ smsId }) => !back.some((spend) => spend.smsId === smsId)))
      if (isAdded || noes.length > 0) await refetchSuggestions()
      remember(null)
      const ids = new Set(back.map(({ smsId }) => smsId))
      // An offer that was not answered goes with the Add it followed, and can come after the next one.
      const [gone, open] = partition(openOffers.current, ({ after }) => ids.has(after.smsId))
      for (const id of gone.flatMap(({ merchantIds }) => merchantIds)) offeredFor.current.delete(id)
      let next: MoreOffer[] = []
      await changeQueue(async (spends) => {
        const others = spends.filter(({ smsId }) => !ids.has(smsId))
        const at = toFront ? 0 : index
        const all = back.length > 1 ? putBack(others, back) : [...others.slice(0, at), ...back, ...others.slice(at)]
        const queue = isAdded ? await withSureSpends(all) : all
        next = await offersFor(queue, open)
        return queue
      })
      showOffers(next)
    })
  }

  const waiting = queryClient.getQueryData<QueuedSpend[]>(QUEUE) ?? []
  // What an offer named can have left the queue meanwhile, on another screen: its format was ignored, say.
  const waitingIds = new Set(waiting.map(({ smsId }) => smsId))
  const offersNow = offers.map((offer) => {
    const spends = offer.more?.spends.filter(({ sms }) => waitingIds.has(sms.smsId)) ?? []
    return { ...offer, more: offer.more && spends.length > 1 ? { ...offer.more, spends } : null }
  })

  // A skipped spend can be brought back from the list of them meanwhile: then it waits already.
  const canUndo = undoable !== null && !waiting.some(({ smsId }) => smsId === undoable.spends[0]?.smsId)

  return {
    add,
    skip,
    keepApart,
    undo,
    canUndo,
    /** The last Add or Skip. It is set before the queue changes, so the card that comes next already has it. */
    done: undoable,
    offers: offersNow,
    addMore,
    closeOffer,
    canAdd,
    question,
    answerQuestion,
    closeQuestion: () => setQuestion(null),
    closeOffers: () => showOffers([]),
  }
}
