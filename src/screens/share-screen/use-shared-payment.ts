import { invalidateExpenseQueries } from '@/hooks/invalidate-expense-queries'
import { KNOWN_MERCHANTS_QUERY_KEY } from '@/hooks/use-known-merchants'
import { loadPickerCategories, useCreatePickerCategory } from '@/hooks/use-picker-categories'
import { SMS_TRANSACTIONS_QUERY_KEY } from '@/hooks/use-sms-transactions'
import { getDrizzleDb } from '@/services/database/db'
import { removeFilesOfGone } from '@/services/kept-files/kept-files'
import { startErrorReason } from '@/services/migrations/start-error-reason'
import { findRecorded, isSameRecorded } from '@/services/shared-payment/find-recorded'
import {
  asSharedPayment,
  judgeSharedPayment,
  readSharedImage,
  type Judgement,
  type PaymentImage,
} from '@/services/shared-payment/judge-shared-payment'
import { findNameOffer, rememberName, type NameOffer } from '@/services/shared-payment/remember-name'
import {
  addSharedPayment,
  changeSavedCategory,
  joinSharedPayment,
  undoSharedPayment,
  type Filed,
  type SavedSharedPayment,
  type SharedPaymentSave,
} from '@/services/shared-payment/save-shared-payment'
import { forgetUnsaved, noteUnsaved, receiptOf, type UnsavedPayment } from '@/services/shared-payment/unsaved-payments'
import { loadKnownMerchants } from '@/services/transaction-ingest/known-merchants'
import type { RecordedPayment, SharedPayment } from '@/types/shared-payment'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import type { NameOfferStatus } from '@/ui/organisms/screenshot-sheet/screenshot-sheet-state'
import { categoryLook, type CategoryLook } from '@/utils/category/category-look'
import { isSheetInFront, keepSharedImage, onShareEvent } from '@/services/share/rose-share'
import { sharedPaymentStep, type NothingReason } from '@/utils/screenshot/shared-payment-step'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { categoryIdOf, findMerchant, startForm, type PaymentFacts, type PaymentForm } from './payment-form'

/** What the sheet shows. The values that the user can change are in the form. */
export type SharedPaymentView =
  | { kind: 'reading' }
  | { kind: 'nothing-to-add'; reason: NothingReason }
  | { kind: 'no-amount' }
  /** `isForm`: the user had checked the payment when it was found. */
  | { kind: 'already-recorded'; recorded: RecordedPayment; isForm: boolean }
  | { kind: 'check'; isEditingAmount: boolean }
  /** `form`: what was saved. The fields can be typed in while a save is under way. */
  | {
      kind: 'added'
      saved: SavedSharedPayment
      form: PaymentForm
      categoryId: number | null
      isUsual: boolean
      /** Null when there is nothing to remember. */
      nameOffer: (NameOffer & { status: NameOfferStatus }) | null
    }
  /** `saved` is null for one that had a screenshot: nothing changed then. */
  | { kind: 'already-in-rose'; recorded: JoinedExpense; saved: SavedSharedPayment | null }

/** A recorded expense as it is now. */
export type JoinedExpense = Pick<RecordedPayment, 'amount' | 'occurredAt' | 'source' | 'merchantName'> & {
  look: CategoryLook
}

const COULD_NOT_SAVE = 'Couldn’t save it. Try again.'
const COULD_NOT_REMEMBER = 'Couldn’t remember the name. Try again.'

// What was looked up is out of date only when the ledger changes at that moment.
const MAX_ATTEMPTS = 3

/** For whom something is done: Rose by itself, or the user who asked for it. */
interface Actor {
  /** Nothing is to be shown or saved any more. */
  isGone: () => boolean
  /** Asked right before a write, and right after it. */
  mayWrite: () => boolean
  /** What it did is saved, and the sheet says so now. */
  onDone?: () => void
}

interface SharedPaymentOptions {
  /** The share. */
  id: string
  /** The copy of the image, which is deleted when the sheet closes and nothing needs it (keepSharedImage). */
  uri: string
  /** The database can be used. */
  isReady: boolean
  /** Rose may add or change something before the user has said anything. */
  canActAlone: boolean
  /** Rose did, and the sheet says so. */
  onActedAlone: () => void
  /** The user answered something. */
  onTouched: () => void
  /** What Rose knows could not be read: why. */
  onFailed: (reason: string) => void
}

/**
 * What becomes of a shared screenshot: it is read, and added, joined to the expense it already is, or shown to the user
 * to decide. What Rose does by itself stops when the user leaves, and is taken back when it was too late to stop: the
 * user has seen nothing of it. What the user asked for goes on, unless they tap Cancel: also when the window has closed,
 * or shows another share. When it isn't saved then, Rose says so the next time it opens (unsaved-payments.ts).
 *
 * Any app can share an image, again and again, or cover the window. So Rose does something by itself only while the sheet
 * is in front, and not after a sheet that nobody answered (untouched-sheet.ts). Otherwise the user checks the payment.
 */
export function useSharedPayment(options: SharedPaymentOptions) {
  const { id, uri, isReady, canActAlone, onActedAlone, onTouched, onFailed } = options
  const queryClient = useQueryClient()
  const createCategory = useCreatePickerCategory()
  const [view, setView] = useState<SharedPaymentView>({ kind: 'reading' })
  const [facts, setFacts] = useState<PaymentFacts | null>(null)
  const [form, setForm] = useState<PaymentForm | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState<string>()
  // The expense that the user said this payment is not.
  const answered = useRef<RecordedPayment | null>(null)
  const hasGone = useRef(false)
  const isCancelled = useRef(false)
  const asked = useRef<Promise<void> | null>(null)
  // What the user asked for last is saved, or was in Rose with its screenshot.
  const isSaved = useRef(false)
  // The expense that is being given the screenshot. It stays when that fails.
  const joining = useRef<RecordedPayment | null>(null)

  // Leaving for the home screen ends the window, and nothing but this says so.
  useEffect(
    () => () => {
      hasGone.current = true
    },
    []
  )

  // Another share takes the place of this one. The sheet stays until the next image is copied, which can take a while.
  useEffect(
    () =>
      onShareEvent('onShare', () => {
        hasGone.current = true
      }),
    []
  )

  useEffect(() => {
    if (isReady) void read()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the database is ready: a new image is a new sheet
  }, [isReady])

  const isHere = () => !hasGone.current && !isCancelled.current
  const rose: Actor = {
    isGone: () => !isHere(),
    mayWrite: () => isHere() && canActAlone && isSheetInFront(id),
    onDone: onActedAlone,
  }
  const user: Actor = { isGone: () => isCancelled.current, mayWrite: () => !isCancelled.current }

  async function read() {
    const now = new Date()
    const found = await readSharedImage(uri, now)
    if (!isHere()) return
    if (found === null || found === 'unreadable') {
      const step = sharedPaymentStep({ payment: found, recorded: null, hasPlace: false })
      if (step.kind === 'nothing-to-add') setView(step)
      return
    }
    let known: PaymentFacts
    let started: PaymentForm
    let judged: Judgement
    try {
      const merchants = await loadKnownMerchants(getDrizzleDb())
      known = { ...found, now, merchants, categories: await loadPickerCategories() }
      judged = await judgeSharedPayment(getDrizzleDb(), found.payment, now)
      started = startForm(known, judged.guessId)
    } catch (error) {
      console.warn('What Rose knows of a shared payment could not be read', error)
      if (isHere()) onFailed(startErrorReason(error))
      return
    }
    if (!isHere()) return
    setFacts(known)
    setForm(started)
    try {
      await decide(known, started, rose, judged)
    } catch (error) {
      // As when the phone has no room for the image. The user can try again.
      console.warn('A shared payment could not be added', error)
      if (!isHere()) return
      setProblem(COULD_NOT_SAVE)
      setView({ kind: 'check', isEditingAmount: false })
    }
  }

  /** Does what the rules say, or asks. `first`: what was just looked up. */
  async function decide(known: PaymentFacts, form: PaymentForm, actor: Actor, first?: Judgement) {
    // Where no amount could be read, the one the user typed counts.
    const typedAmount = known.payment.amount === null && form.amount !== '' ? Number(form.amount) : undefined
    const look = () =>
      judgeSharedPayment(getDrizzleDb(), known.payment, known.now, { typedAmount, answered: answered.current })
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const { step, recorded, sure, guessId } = (attempt === 0 && first) || (await look())
      if (actor.isGone()) return
      if (step.kind === 'nothing-to-add') return setView(step)
      if (step.kind === 'no-amount') return setView({ kind: 'no-amount' })
      const isToSave = step.kind === 'added' || (step.kind === 'already-in-rose' && !recorded?.hasScreenshot)
      if (step.kind === 'check' || (isToSave && !actor.mayWrite())) {
        // Rose can know the category by the amount.
        setForm({ ...form, guessId: guessId ?? form.guessId })
        return setView({ kind: 'check', isEditingAmount: false })
      }
      if (step.kind === 'already-recorded' && recorded) {
        setForm(form)
        return setView({ kind: 'already-recorded', recorded, isForm: false })
      }
      if (step.kind === 'already-in-rose' && recorded) {
        if (await join(known, form, recorded, null, actor)) return
      }
      if (step.kind === 'added' && sure) {
        const isCategoryPicked = form.pickedId !== null
        const categoryId = form.pickedId ?? sure.categoryId
        const filed = { merchantId: sure.merchantId, categoryId, isCategoryPicked }
        if (await add(known, form, filed, actor, !isCategoryPicked)) return
      }
    }
    throw new Error('What a shared payment may be kept changing')
  }

  /** Add under Check and add: as decide, but the user has checked it. */
  async function addChecked(known: PaymentFacts, form: PaymentForm) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const recorded = await findRecorded(getDrizzleDb(), paymentOf(known, form))
      if (user.isGone()) return
      if (recorded && !isSameRecorded(recorded, answered.current)) {
        if (recorded.kind === 'maybe') {
          // The question is about what was saved for, not about what was typed since.
          setForm(form)
          return setView({ kind: 'already-recorded', recorded, isForm: true })
        }
        if (await join(known, form, recorded, null, user)) return
      } else if (await add(known, form, filedBy(known, form), user, false)) return
    }
    throw new Error('What a shared payment may be kept changing')
  }

  /** Each resolves to false when the ledger has changed: look again. */
  async function add(
    known: PaymentFacts,
    form: PaymentForm,
    filed: Filed,
    actor: Actor,
    isUsual: boolean
  ): Promise<boolean> {
    const saved = await addSharedPayment(
      getDrizzleDb(),
      paymentOf(known, form),
      filed,
      shotOf(known),
      answered.current,
      { isWanted: actor.mayWrite }
    )
    const offer = typeof saved === 'object' ? await offerFor(saved, known, form) : null
    return settle(known, saved, actor, (saved) => ({
      kind: 'added',
      saved,
      form,
      categoryId: filed.categoryId,
      isUsual,
      nameOffer: offer && { ...offer, status: 'open' },
    }))
  }

  async function join(
    known: PaymentFacts,
    form: PaymentForm,
    recorded: RecordedPayment,
    filed: Filed | null,
    actor: Actor
  ): Promise<boolean> {
    if (recorded.hasScreenshot) {
      setSaved(known)
      setView({ kind: 'already-in-rose', recorded: asJoined(known, form, recorded, null), saved: null })
      return true
    }
    joining.current = recorded
    const saved = await joinSharedPayment(getDrizzleDb(), paymentOf(known, form), recorded, filed, shotOf(known), {
      isWanted: actor.mayWrite,
    })
    joining.current = null
    return settle(known, saved, actor, (saved) => ({
      kind: 'already-in-rose',
      recorded: asJoined(known, form, recorded, filed),
      saved,
    }))
  }

  async function settle(
    known: PaymentFacts,
    saved: SharedPaymentSave,
    actor: Actor,
    show: (saved: SavedSharedPayment) => SharedPaymentView
  ): Promise<boolean> {
    if (saved === 'changed') return false
    const isKept = saved !== 'stopped' && actor.mayWrite()
    if (isKept) {
      setSaved(known)
      actor.onDone?.()
      setView(show(saved))
    } else {
      if (saved !== 'stopped') await undoSharedPayment(getDrizzleDb(), saved)
      // Something covered the window meanwhile: the sheet is still there, for the user to decide.
      if (!actor.isGone()) setView({ kind: 'check', isEditingAmount: false })
    }
    if (saved !== 'stopped') refreshRose()
    return true
  }

  /** An earlier try for the same receipt counts for nothing any more. */
  function setSaved(known: PaymentFacts) {
    isSaved.current = true
    forgetUnsaved(receiptOf(known.payment))
  }

  /** The expense is saved: that Rose can't look this up is no reason to say anything else. */
  async function offerFor({ transactionId }: SavedSharedPayment, { payment }: PaymentFacts, form: PaymentForm) {
    if (!payment.merchant || form.merchant === form.firstMerchant) return null
    try {
      return await findNameOffer(getDrizzleDb(), transactionId, { read: payment.merchant, typed: form.merchant })
    } catch (error) {
      console.warn('Whether to remember the name on a receipt could not be looked up', error)
      return null
    }
  }

  /** Rose can be open behind the other app. */
  function refreshRose() {
    invalidateExpenseQueries(queryClient)
    queryClient.invalidateQueries({ queryKey: KNOWN_MERCHANTS_QUERY_KEY })
  }

  /** The spends that wait for review are looked up by the names there are. */
  function refreshAfterNames() {
    refreshRose()
    queryClient.invalidateQueries({ queryKey: [SMS_TRANSACTIONS_QUERY_KEY] })
  }

  /** What the user asked for: one at a time. `failed`: what the sheet says when it could not be done. */
  function run(
    work: (known: PaymentFacts, form: PaymentForm) => Promise<void>,
    failed = COULD_NOT_SAVE
  ): Promise<void> {
    if (asked.current || !facts || !form) return Promise.resolve()
    onTouched()
    setIsSaving(true)
    setProblem(undefined)
    // The sheet can go at any moment from here on, and with it its own hold on the image.
    const letGo = keepSharedImage(id)
    asked.current = work(facts, form)
      .catch((error) => {
        console.warn('An answer about a shared payment could not be saved', error)
        setProblem(failed)
      })
      .finally(() => {
        letGo()
        asked.current = null
        setIsSaving(false)
      })
    return asked.current
  }

  function unsavedOf(known: PaymentFacts, form: PaymentForm): UnsavedPayment {
    const receipt = receiptOf(known.payment)
    const recorded = joining.current
    if (recorded) return { receipt, merchant: recorded.merchantName ?? '', amount: recorded.amount, isRecorded: true }
    const merchant = findMerchant(known.merchants, form.merchant)?.name || form.merchant.trim()
    return { receipt, merchant, amount: Number(form.amount) }
  }

  /**
   * What the user asked to save the payment with. It can fail, or end in a question (another expense may be it), when
   * the sheet that says so is not there any more.
   */
  function save(work: (known: PaymentFacts, form: PaymentForm) => Promise<void>): Promise<void> {
    return run(async (known, form) => {
      isSaved.current = false
      joining.current = null
      try {
        await work(known, form)
      } finally {
        const isSeen = !hasGone.current && isSheetInFront(id)
        if (!isSaved.current && !isSeen && !isCancelled.current) {
          noteUnsaved(unsavedOf(known, form))
        }
      }
    })
  }

  return {
    view,
    facts,
    form,
    isSaving,
    problem,

    /** Resolves once what the user asked for has ended, or at once with Cancel. */
    async leave({ isCancel = false } = {}): Promise<void> {
      hasGone.current = true
      isCancelled.current = isCancel
      // The user has seen what became of the receipt, or does not want it.
      if (facts && (isCancel || !asked.current)) forgetUnsaved(receiptOf(facts.payment))
      if (!isCancel) await asked.current
    },

    changeForm(values: Partial<PaymentForm>) {
      onTouched()
      setForm((current) => current && { ...current, ...values })
    },
    editAmount() {
      onTouched()
      setView({ kind: 'check', isEditingAmount: true })
    },
    /** Without this the keyboard would open again after the categories. */
    stopEditing() {
      if (view.kind === 'check' && Number(form?.amount) > 0) setView({ kind: 'check', isEditingAmount: false })
    },

    addAnyway() {
      onTouched()
      setView({ kind: 'check', isEditingAmount: form?.amount === '' })
    },

    add: () => save((known, form) => (view.kind === 'no-amount' ? decide(known, form, user) : addChecked(known, form))),

    addAsNew: () =>
      save((known, form) => {
        if (view.kind !== 'already-recorded') return Promise.resolve()
        answered.current = view.recorded
        return view.isForm ? addChecked(known, form) : decide(known, form, user)
      }),

    /** For one the user has not deleted. */
    sameExpense: () =>
      save(async (known, form) => {
        if (view.kind !== 'already-recorded') return
        const { recorded, isForm } = view
        if (await join(known, form, recorded, filedBy(known, form), user)) return
        await (isForm ? addChecked(known, form) : decide(known, form, user))
      }),

    /** Resolves to whether it is taken back. */
    async undo(): Promise<boolean> {
      let isDone = false
      await run(async () => {
        const saved = view.kind === 'added' || view.kind === 'already-in-rose' ? view.saved : null
        if (saved) await undoSharedPayment(getDrizzleDb(), saved)
        // The user may have put a receipt with the expense meanwhile, on its page in Rose.
        await removeFilesOfGone(getDrizzleDb())
        if (saved?.rememberedName) refreshAfterNames()
        else refreshRose()
        isDone = true
      })
      return isDone
    },

    chooseCategory(categoryId: number) {
      onTouched()
      if (view.kind !== 'added') {
        setForm((current) => current && { ...current, pickedId: categoryId })
        return
      }
      void run(async () => {
        await changeSavedCategory(getDrizzleDb(), view.saved, categoryId)
        setView({ ...view, categoryId, isUsual: false })
        refreshRose()
      })
    },

    /** Yes to the offer under Added. */
    rememberName: () =>
      run(async () => {
        if (view.kind !== 'added' || view.nameOffer?.status !== 'open') return
        const { saved, nameOffer } = view
        const rememberedName = await rememberName(getDrizzleDb(), saved, nameOffer)
        const status = rememberedName ? 'remembered' : 'changed'
        setView({ ...view, saved: { ...saved, rememberedName }, nameOffer: { ...nameOffer, status } })
        if (rememberedName) refreshAfterNames()
      }, COULD_NOT_REMEMBER),

    async createCategory(name: string): Promise<PickerCategory> {
      const category = await createCategory(name)
      setFacts((current) => {
        if (!current || current.categories.some(({ id }) => id === category.id)) return current
        return { ...current, categories: [...current.categories, category] }
      })
      return category
    },
  }
}

function shotOf({ image, payment }: PaymentImage) {
  const { crop, marks, reading, app } = payment
  return { image, crop, marks, reading, app }
}

function filedBy(facts: PaymentFacts, form: PaymentForm): Filed {
  return { categoryId: categoryIdOf(facts, form), isCategoryPicked: form.pickedId !== null }
}

/** The payment with what the form has. A name that was not changed is looked up as the receipt has it. */
function paymentOf({ payment, now }: PaymentFacts, form: PaymentForm): SharedPayment {
  const shared = asSharedPayment(payment, Number(form.amount), now)
  return form.merchant === form.firstMerchant ? shared : { ...shared, merchantName: form.merchant }
}

/** The recorded expense after joinSharedPayment. */
function asJoined(
  facts: PaymentFacts,
  form: PaymentForm,
  recorded: RecordedPayment,
  filed: Filed | null
): JoinedExpense {
  const { amount, occurredAt, source, merchantName, category } = recorded
  const name = findMerchant(facts.merchants, form.merchant)?.name || form.merchant.trim() || null
  const isFiled = filed !== null && (filed.isCategoryPicked || category === null)
  const filedUnder = isFiled ? facts.categories.find(({ id }) => id === filed.categoryId) : undefined
  return {
    amount,
    occurredAt,
    source,
    merchantName: merchantName ?? (filed && name),
    look: filedUnder?.look ?? categoryLook(category),
  }
}
