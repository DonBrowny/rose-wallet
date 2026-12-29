import { isShareInFront, onShareEvent } from '@/services/share/rose-share'
import { forgetUnsaved, showUnsaved, useShownUnsaved } from '@/services/shared-payment/unsaved-payments'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { useIsFocused } from 'expo-router'
import { useEffect, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import { useMMKVString } from 'react-native-mmkv'

const onWindowChange = (listener: () => void) => onShareEvent('onWindowChange', listener)

/**
 * The shared payments that could not be saved after the share sheet had gone, for Home to say so. They are taken off the
 * phone only when the user can see that: Home can be there behind the app that shares, or behind the share sheet.
 * `now` changes when the app comes back to the front (useToday). `isReady`: Home has room for its banners.
 */
export function useUnsavedPayments(now: Date, isReady: boolean) {
  const [waiting] = useMMKVString(MMKV_KEYS.SHARE.UNSAVED_PAYMENTS, storage)
  const isCovered = useSyncExternalStore(onWindowChange, isShareInFront)
  const isFocused = useIsFocused()
  const payments = useShownUnsaved()

  useEffect(() => {
    if (waiting && isReady && isFocused && !isCovered && AppState.currentState === 'active') showUnsaved()
  }, [waiting, isReady, isFocused, isCovered, now])

  return { payments, close: forgetUnsaved }
}
