import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { ReadPayment } from '@/types/read-payment'
import { encryptText, tryDecryptText } from '@/utils/crypto/secure-text'
import { storage } from '@/utils/mmkv/storage'
import { create } from 'zustand'

// Shared payments that the user asked Rose to save, and that aren't saved, when the share sheet had gone and could not
// say so. Rose does the next time it opens (use-unsaved-payments.ts). Until it has, they wait on the phone, encrypted as
// the messages are; from then on they are only in memory, until the user closes the banner or saves the payment.

export interface UnsavedPayment {
  /** What was read in the image (receiptOf): the same image shared again has the same one. */
  receipt: string
  /** '' for none. */
  merchant: string
  amount: number
  /**
   * The expense is in Rose, with this merchant and amount, and only its screenshot could not be put with it. Without
   * this, the payment is not in Rose.
   */
  isRecorded?: boolean
}

const KEY = MMKV_KEYS.SHARE.UNSAVED_PAYMENTS

const useShown = create<{ payments: UnsavedPayment[] }>(() => ({ payments: [] }))

/** The payments that Rose shows now. */
export function useShownUnsaved(): UnsavedPayment[] {
  return useShown((state) => state.payments)
}

export function receiptOf({ app, merchant, amount, date, reference }: ReadPayment): string {
  return JSON.stringify([app, merchant, amount, date, reference])
}

function readWaiting(): UnsavedPayment[] {
  const stored = storage.getString(KEY)
  if (!stored) return []
  const json = tryDecryptText(stored)
  return json ? (JSON.parse(json) as UnsavedPayment[]) : []
}

function writeWaiting(payments: UnsavedPayment[]): void {
  if (payments.length === 0) storage.remove(KEY)
  else storage.set(KEY, encryptText(JSON.stringify(payments)))
}

const without = (payments: UnsavedPayment[], receipt: string) => payments.filter((each) => each.receipt !== receipt)

/** For Rose to say the next time it opens. */
export function noteUnsaved(payment: UnsavedPayment): void {
  writeWaiting([...without(readWaiting(), payment.receipt), payment])
}

/** The payment is saved after all, or the user has closed its banner. */
export function forgetUnsaved(receipt: string): void {
  if (storage.contains(KEY)) writeWaiting(without(readWaiting(), receipt))
  useShown.setState(({ payments }) => ({ payments: without(payments, receipt) }))
}

/** The user sees them from now on: nothing of them stays on the phone. */
export function showUnsaved(): void {
  const waiting = readWaiting()
  const receipts = new Set(waiting.map(({ receipt }) => receipt))
  useShown.setState(({ payments }) => ({
    payments: [...payments.filter(({ receipt }) => !receipts.has(receipt)), ...waiting],
  }))
  storage.remove(KEY)
}
