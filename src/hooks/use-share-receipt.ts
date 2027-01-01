import { getDrizzleDb } from '@/services/database/db'
import { makeShareCopy } from '@/services/receipts/share-copy'
import { showToast } from '@/ui/molecules/toast/toast-host'
import { receiptProblemToast } from '@/utils/receipt/receipt-words'
import * as Sharing from 'expo-sharing'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

/**
 * Hands a plain copy of a receipt to Android's share sheet. A second tap does nothing until that has taken it: another copy
 * would delete this one. When the user leaves while the copy is made, no share sheet opens: it would be over another
 * screen, and Android opens none for an app that is not in front.
 */
export function useShareReceipt() {
  const [isPreparing, setIsPreparing] = useState(false)
  const isBusy = useRef(false)
  const isHere = useRef(false)

  useEffect(() => {
    isHere.current = true
    return () => {
      isHere.current = false
    }
  }, [])

  async function share(receiptId: number): Promise<void> {
    if (isBusy.current) return
    isBusy.current = true
    setIsPreparing(true)
    try {
      const { uri, mimeType } = await makeShareCopy(getDrizzleDb(), receiptId)
      setIsPreparing(false)
      if (isHere.current && AppState.currentState === 'active')
        await Sharing.shareAsync(uri, { mimeType, dialogTitle: 'Share the receipt' })
    } catch (error) {
      console.warn('A receipt was not shared', error)
      setIsPreparing(false)
      if (isHere.current) showToast(receiptProblemToast({ kind: 'not-shared' }))
    } finally {
      isBusy.current = false
    }
  }

  return { isPreparing, share }
}
