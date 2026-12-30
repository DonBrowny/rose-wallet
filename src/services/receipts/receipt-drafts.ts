import type { StoredReceipt } from '@/services/database/receipts-repository'
import type { ReceiptPreview } from '@/types/receipt'
import type { IncomingFile } from '@/types/receipt-file'
import type { RefusedReceipt } from '@/types/receipt-store'
import { createStore } from 'zustand'
import { storeInTurn } from './add-receipts'
import { readStoredPreview, type StoreReceiptResult } from './receipts'
import { discardStoredReceipt } from './store-receipt'

// The receipts of a form whose expense is not saved yet (New expense). Their encrypted files are written as soon as one
// is chosen, and have no row: they are this form's to give to an expense or to delete. When Rose ends first, the next
// start deletes them (clean-up-receipts.ts), and as long as she runs it leaves them alone.

/** A receipt that waits for its expense. */
export interface ReceiptDraft {
  /** Its id counts within the form. */
  preview: ReceiptPreview
  stored: StoredReceipt
}

export interface ReceiptDraftsState {
  /** In the order in which they were stored. */
  drafts: ReceiptDraft[]
  /** How many more are being stored. */
  adding: number
}

/**
 * - `open`: the user fills the form in.
 * - `saving`: they tapped Save. The receipts are kept for it, also when they leave.
 * - `done`: the expense has the receipts, or nobody wants them.
 */
type Phase = 'open' | 'saving' | 'done'

/** A file that is on its way into the form. */
interface Coming {
  work: Promise<StoreReceiptResult>
  /** Resolves once its place in the form has become a receipt, or has gone. */
  done: Promise<unknown>
  /** An expense waits for it now, and no longer the form. */
  isHandedOver: boolean
}

export type DraftReceipts = ReturnType<typeof createDraftReceipts>

export function createDraftReceipts() {
  const store = createStore<ReceiptDraftsState>(() => ({ drafts: [], adding: 0 }))
  const coming = new Set<Coming>()
  let phase: Phase = 'open'
  let isHere = false
  let lastId = 0

  const isWanted = () => phase === 'saving' || (phase === 'open' && isHere)

  function discardDrafts() {
    store.getState().drafts.forEach(({ stored }) => discardStoredReceipt(stored))
    store.setState({ drafts: [] })
  }

  /** The file is stored, or refused. Gives what to tell the user, if it is still for this form to tell. */
  async function arrive(file: Coming): Promise<{ status: 'kept' } | RefusedReceipt | null> {
    const result = await file.work
    const image = result.status === 'stored' && isWanted() ? await readStoredPreview(result.stored) : null
    coming.delete(file)
    if (file.isHandedOver) return null
    if (!isWanted()) {
      if (result.status === 'stored') discardStoredReceipt(result.stored)
      return null
    }
    const { drafts, adding } = store.getState()
    if (result.status === 'refused') {
      store.setState({ adding: adding - 1 })
      return result
    }
    const { stored } = result
    const draft = { preview: { id: ++lastId, kind: stored.kind, image }, stored }
    store.setState({ drafts: [...drafts, draft], adding: adding - 1 })
    return { status: 'kept' }
  }

  return {
    store,

    /** The form is on the screen. */
    open(): void {
      isHere = true
    },

    /** The form is gone: the user left, or Android closed its window. Its files go, unless it is being saved. */
    close(): void {
      isHere = false
      if (phase === 'open') discardDrafts()
    },

    isHere: () => isHere,

    isSaving: () => phase !== 'open',

    /**
     * Stores a file, which has its place at once. Resolves to what to tell the user: null when the form is gone, or when
     * an expense waits for the file by now. It never rejects.
     */
    add(file: IncomingFile) {
      store.setState(({ adding }) => ({ adding: adding + 1 }))
      const one: Coming = {
        work: storeInTurn(file, () => one.isHandedOver || isWanted()),
        done: Promise.resolve(),
        isHandedOver: false,
      }
      coming.add(one)
      const told = arrive(one)
      one.done = told
      return told
    },

    /** Takes a receipt out of the form. Its files stay until it is put back or discarded. */
    takeOff(id: number): ReceiptDraft | undefined {
      const { drafts } = store.getState()
      const draft = drafts.find(({ preview }) => preview.id === id)
      if (draft) store.setState({ drafts: drafts.filter((one) => one !== draft) })
      return draft
    },

    /** Puts one back where it was. */
    putBack(draft: ReceiptDraft): void {
      if (phase !== 'open' || !isHere) return discardStoredReceipt(draft.stored)
      const inOrder = (a: ReceiptDraft, b: ReceiptDraft) => a.preview.id - b.preview.id
      store.setState(({ drafts }) => ({ drafts: [...drafts, draft].sort(inOrder) }))
    },

    /** The user tapped Save. False when that was so already, or when everything is done. */
    startSaving(): boolean {
      if (phase !== 'open') return false
      phase = 'saving'
      return true
    },

    /** Nothing is saved, and the form is as it was. When the user has left it meanwhile, its files go. */
    stopSaving(): void {
      if (phase !== 'saving') return
      phase = 'open'
      if (!isHere) discardDrafts()
    },

    /** Resolves once each file is stored or refused, and after `ms` in any case: a cloud app may never give one. */
    async settled(ms: number): Promise<void> {
      if (coming.size === 0) return
      let timer: ReturnType<typeof setTimeout> | undefined
      const tooLong = new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)))
      await Promise.race([Promise.all([...coming].map(({ done }) => done)), tooLong])
      clearTimeout(timer)
    },

    /**
     * An expense has the receipts of `saved` now, each with its row or deleted. Gives the others, each of which it is to
     * get once it is stored. What the form shows stays as it is while it slides away.
     */
    handOver(saved: readonly StoredReceipt[]): Promise<StoreReceiptResult>[] {
      phase = 'done'
      const others = store
        .getState()
        .drafts.filter(({ stored }) => !saved.includes(stored))
        .map(({ stored }) => Promise.resolve({ status: 'stored' as const, stored }))
      return [
        ...others,
        ...[...coming].map((file) => {
          file.isHandedOver = true
          return file.work
        }),
      ]
    },

    /** Nobody wants the receipts: their files go, also those that are still on their way. */
    discard(): void {
      phase = 'done'
      store.getState().drafts.forEach(({ stored }) => discardStoredReceipt(stored))
    },
  }
}
