import { fetchExpenseDetail } from '@/services/database/transactions-repository'
import { getDrizzleDb } from '@/services/database/db'
import { addReceipts } from '@/services/receipts/add-receipts'
import { chooseFiles } from '@/services/receipts/choose-files'
import { deletePlainCopy } from '@/services/receipts/receipt-copies'
import { takePhoto, takeWaitingPhoto } from '@/services/receipts/take-photo'
import type { KeptReceipt } from '@/types/receipt'
import type { IncomingFile } from '@/types/receipt-file'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { queueToast, showToast, type ToastRequest } from '@/ui/molecules/toast/toast-host'
import { expenseTitle } from '@/utils/expense/expense-title'
import { storage } from '@/utils/mmkv/storage'
import { keptCount, receiptProblems } from '@/utils/receipt/receipt-problems'
import { photoKeptMessage, receiptProblemToast, receiptsAddedLabel } from '@/utils/receipt/receipt-words'
import { RECEIPTS_ON } from '@/utils/receipt/receipts-on'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'
import {
  changeAddingReceipts,
  EXPENSE_RECEIPTS_QUERY_KEY,
  roomForReceipts,
  showAddedReceipt,
  useAddingReceipts,
} from './use-expense-receipts'
import { useIsScreenFocused } from './use-is-screen-focused'

/**
 * Takes a photo or chooses files, and keeps them with an expense. `kept` is how many receipts it has. Each file has its
 * place at once (`adding`), and storing goes on when the user leaves. A file that can't be kept says why in a toast,
 * wherever the user is by then.
 */
export function useAddReceipts(expenseId: number, kept: number) {
  const queryClient = useQueryClient()
  const adding = useAddingReceipts(expenseId)
  const isFocused = useIsScreenFocused()
  // Asked later, by what goes on when this screen is gone.
  const isHere = useRef(false)
  const isInFront = useRef(false)

  useEffect(() => {
    isHere.current = true
    return () => {
      isHere.current = false
      isInFront.current = false
    }
  }, [])
  useEffect(() => {
    isInFront.current = isFocused
  }, [isFocused])

  async function add(files: readonly IncomingFile[], leftOut = 0, room = files.length) {
    const results = await store(queryClient, expenseId, files)
    const toasts: ToastRequest[] = receiptProblems(results, { leftOut, room }).map(receiptProblemToast)
    const added = keptCount(results)
    if (added > 0 && isInFront.current) {
      // One announcement: TalkBack would break off the first of two.
      const total = queryClient.getQueryData<KeptReceipt[]>([EXPENSE_RECEIPTS_QUERY_KEY, expenseId])?.length ?? added
      const [first] = toasts
      AccessibilityInfo.announceForAccessibility(
        [receiptsAddedLabel(added, total), first?.message].filter(Boolean).join(' ')
      )
      if (first) first.isSpokenElsewhere = true
    }
    toasts.forEach(queueToast)
  }

  return {
    adding,

    async takePhoto() {
      // Before the camera opens: Android can end Rose from then on, and the photo waits for the next start.
      storage.set(MMKV_KEYS.RECEIPTS.PHOTO_FOR, expenseId)
      let photo: IncomingFile | null
      try {
        photo = await takePhoto()
      } catch {
        showToast(receiptProblemToast({ kind: 'no-camera' }))
        return
      }
      if (!photo) return
      // Android had closed only the window: Rose starts at Home again, and this screen is gone.
      if (isHere.current) await add([photo])
      else await keepPhotoLater(queryClient, expenseId, photo)
    },

    async chooseFiles() {
      const room = roomForReceipts(kept, adding)
      try {
        const { files, leftOut } = await chooseFiles(room)
        if (files.length > 0) await add(files, leftOut, room)
      } catch {
        showToast(receiptProblemToast({ kind: 'unreadable', count: 1 }))
      }
    },
  }
}

function store(queryClient: QueryClient, expenseId: number, files: readonly IncomingFile[]) {
  changeAddingReceipts(expenseId, files.length)
  return addReceipts(getDrizzleDb(), expenseId, files, (result) => showAddedReceipt(queryClient, expenseId, result))
}

/**
 * Keeps a photo whose screen is gone, and says so where the user is, on Home. One that is not whole goes, and so does one
 * whose expense is gone: the user came back to neither.
 */
async function keepPhotoLater(queryClient: QueryClient, expenseId: number | undefined, photo: IncomingFile) {
  const expense = expenseId === undefined ? null : await fetchExpenseDetail(getDrizzleDb(), expenseId)
  if (!expense) return deletePlainCopy(photo.uri)
  const results = await store(queryClient, expense.id, [photo])
  if (keptCount(results) > 0) queueToast({ message: photoKeptMessage(expenseTitle(expense), expense.amount) })
  // The phone is full: the user can still do something about that.
  const problems = receiptProblems(results, { leftOut: 0, room: 1 }).filter(({ kind }) => kind !== 'unreadable')
  problems.map(receiptProblemToast).forEach(queueToast)
}

/**
 * Keeps the photo that was taken after Android had ended Rose behind the camera. For the main window only, each time it
 * starts: the share sheet can start Rose while the camera is still open.
 */
export function useWaitingPhoto(): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!RECEIPTS_ON) return
    takeWaitingPhoto()
      .then((photo) => photo && keepPhotoLater(queryClient, storage.getNumber(MMKV_KEYS.RECEIPTS.PHOTO_FOR), photo))
      .catch((error) => console.warn('A photo that waited was not kept', error))
  }, [queryClient])
}
