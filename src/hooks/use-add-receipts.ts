import { fetchExpenseDetail } from '@/services/database/transactions-repository'
import { getDrizzleDb } from '@/services/database/db'
import { addReceipts, addStoring } from '@/services/receipts/add-receipts'
import { deletePlainCopy } from '@/services/receipts/receipt-copies'
import type { StoreReceiptResult } from '@/services/receipts/receipts'
import { takeWaitingPhoto } from '@/services/receipts/take-photo'
import type { KeptReceipt } from '@/types/receipt'
import type { IncomingFile } from '@/types/receipt-file'
import type { KeepReceiptResult } from '@/types/receipt-store'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { queueToast } from '@/ui/molecules/toast/toast-host'
import { expenseTitle } from '@/utils/expense/expense-title'
import { storage } from '@/utils/mmkv/storage'
import { keptCount, receiptProblems } from '@/utils/receipt/receipt-problems'
import { photoKeptMessage, receiptProblemToast } from '@/utils/receipt/receipt-words'
import { RECEIPTS_ON } from '@/utils/receipt/receipts-on'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { askForFiles, askForPhoto } from './ask-for-receipts'
import { receiptToasts, toldTogether } from './tell-receipts'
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
    const told = toldTogether({ count: files.length, leftOut, room }, (results, chosen) => {
      const total = queryClient.getQueryData<KeptReceipt[]>([EXPENSE_RECEIPTS_QUERY_KEY, expenseId])?.length
      const heard = isInFront.current ? (total ?? keptCount(results)) : null
      receiptToasts(results, chosen, heard).forEach(queueToast)
    })
    await store(queryClient, expenseId, files, told.add)
    told.end()
  }

  return {
    adding,

    async takePhoto() {
      const photo = await askForPhoto(expenseId)
      if (!photo) return
      // Android had closed only the window: Rose starts at Home again, and this screen is gone.
      if (isHere.current) await add([photo])
      else await keepPhotoLater(queryClient, expenseId, photo)
    },

    async chooseFiles() {
      const room = roomForReceipts(kept, adding)
      const { files, leftOut } = await askForFiles(room)
      if (files.length > 0) await add(files, leftOut, room)
    },
  }
}

function store(
  queryClient: QueryClient,
  expenseId: number,
  files: readonly IncomingFile[],
  onShown?: (result: KeepReceiptResult) => void
) {
  changeAddingReceipts(expenseId, files.length)
  return addReceipts(getDrizzleDb(), expenseId, files, async (result) => {
    await showAddedReceipt(queryClient, expenseId, result)
    onShown?.(result)
  })
}

/**
 * Keeps the files with an expense that were still being stored when it was saved on New expense. Its page shows a place for
 * each. Why one can't be kept is said wherever the user is by then. `isRoomTold`: they know that not all of them fit.
 */
export async function addRestOfReceipts(
  queryClient: QueryClient,
  expenseId: number,
  storing: readonly Promise<StoreReceiptResult>[],
  isRoomTold: boolean
): Promise<void> {
  if (storing.length === 0) return
  changeAddingReceipts(expenseId, storing.length)
  const told = toldTogether({ count: storing.length }, (results, chosen) => {
    const news = results.filter((result) => result.status === 'kept' || result.reason !== 'no-room' || !isRoomTold)
    receiptToasts(news, chosen, null).forEach(queueToast)
  })
  await addStoring(getDrizzleDb(), expenseId, storing, async (result) => {
    await showAddedReceipt(queryClient, expenseId, result)
    told.add(result)
  })
  told.end()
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
