import { createDraftReceipts } from '@/services/receipts/receipt-drafts'
import { deletePlainCopy } from '@/services/receipts/receipt-copies'
import type { ReceiptPreview } from '@/types/receipt'
import type { IncomingFile } from '@/types/receipt-file'
import { hideToast, queueToast, showToast, type ToastRequest } from '@/ui/molecules/toast/toast-host'
import { RECEIPT_TAKEN_OFF, receiptProblemToast } from '@/utils/receipt/receipt-words'
import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { askForFiles, askForPhoto } from './ask-for-receipts'
import { receiptToasts, toldTogether } from './tell-receipts'

export type ReceiptDrafts = ReturnType<typeof useReceiptDrafts>

/**
 * The receipts of an expense that is not saved yet. Each file has its place at once, and is a plain copy until Save, which
 * encrypts it. They go with the form, when the user leaves it or Android closes its window: nothing keeps them for later.
 */
export function useReceiptDrafts() {
  const [form] = useState(createDraftReceipts)
  const { drafts, adding } = useStore(form.store)
  /** The toast about the receipt that was taken off last, while it shows: its Undo puts that one back. */
  const takenOff = useRef<number | null>(null)
  /** From Save until it is over: what the user is told then, because its own toast would take the place of these. */
  const heldBack = useRef<ToastRequest[] | null>(null)

  useEffect(() => {
    form.open()
    return () => {
      form.close()
      endUndo()
    }
  }, [form])

  /** The receipt that was taken off goes for good. */
  function endUndo() {
    if (takenOff.current !== null) hideToast(takenOff.current)
  }

  async function add(files: readonly IncomingFile[], leftOut = 0, room = files.length) {
    // It could not come back: five is the most.
    if (form.room() <= files.length) endUndo()

    const told = toldTogether({ count: files.length, leftOut, room }, (results, chosen) => {
      if (!form.isHere() && !form.isSaving()) return
      const total = form.isHere() ? form.store.getState().drafts.length : null
      const toasts = receiptToasts(results, chosen, total)
      if (heldBack.current) heldBack.current.push(...toasts)
      else toasts.forEach(queueToast)
    })
    await Promise.all(
      files.map(async (file) => {
        const result = await form.add(file)
        if (result) told.add(result)
      })
    )
    told.end()
  }

  return {
    form,
    receipts: drafts.map(({ id, checked, image }): ReceiptPreview => ({ id, kind: checked.kind, image })),
    adding,

    /**
     * The user asks for another one. When that takes the last place, the one they took off can't come back: its toast lies
     * over the sheet, and Undo there would make it six.
     */
    startAdding() {
      if (form.room() <= 1) endUndo()
    },

    async takePhoto() {
      const photo = await askForPhoto(null)
      if (!photo) return
      if (form.isHere()) await add([photo])
      // Android had closed the window behind the camera, and the form with it.
      else deletePlainCopy(photo.uri)
    },

    async chooseFiles() {
      const room = form.room()
      const { files, leftOut } = await askForFiles(room)
      if (files.length + leftOut > 0 && form.isHere()) await add(files, leftOut, room)
    },

    takeOff(id: number) {
      const draft = form.takeOff(id)
      if (!draft) return
      const toast = showToast({
        message: RECEIPT_TAKEN_OFF,
        action: {
          label: 'Undo',
          onPress: () => {
            takenOff.current = null
            if (!form.putBack(draft) && form.isHere()) queueToast(receiptProblemToast({ kind: 'no-room', count: 1 }))
          },
        },
        onGone: () => {
          if (takenOff.current === toast) takenOff.current = null
          form.forget(draft)
        },
      })
      takenOff.current = toast
    },

    /** The user taps Save: false when that was so already. What they took off is gone then. */
    startSaving(): boolean {
      if (!form.startSaving()) return false
      heldBack.current = []
      endUndo()
      return true
    },

    /** The save is over, and has said so. */
    tellHeldBack() {
      const toasts = heldBack.current ?? []
      heldBack.current = null
      toasts.forEach(queueToast)
    },
  }
}
