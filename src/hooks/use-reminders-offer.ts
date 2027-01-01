import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'
import { remindersOfferAgo, toOfferedFor, withOffer } from '@/utils/reminder/reminders-offer'
import { SCAN_REMINDERS_ON } from '@/utils/reminder/scan-reminders-on'
import { useEffect } from 'react'
import { useMMKVBoolean, useMMKVNumber, useMMKVString } from 'react-native-mmkv'

/**
 * The line on the result of a late scan that says reminders exist (#294 part 4): the words of the count ("12 days
 * ago"), or undefined for no line. It counts once for that scan, when `isShown`: the result is on the screen.
 */
export function useRemindersOffer(scanAt: number | undefined, isShown: boolean): string | undefined {
  const [readBefore] = useMMKVNumber(MMKV_KEYS.SMS.LAST_ADDING_SCAN_READ_BEFORE, storage)
  const [on] = useMMKVBoolean(MMKV_KEYS.REMINDERS.ON, storage)
  const [everOn] = useMMKVBoolean(MMKV_KEYS.REMINDERS.EVER_ON, storage)
  const [offeredValue, setOffered] = useMMKVString(MMKV_KEYS.REMINDERS.OFFERED_FOR, storage)
  const offeredFor = toOfferedFor(offeredValue)
  const ago = SCAN_REMINDERS_ON
    ? remindersOfferAgo({ scanAt, readBefore, everOn: on === true || everOn === true, offeredFor })
    : null
  const toCount = isShown && ago !== null && scanAt !== undefined && !offeredFor.includes(scanAt) ? scanAt : undefined

  useEffect(() => {
    if (toCount === undefined) return
    setOffered(JSON.stringify(withOffer(toOfferedFor(storage.getString(MMKV_KEYS.REMINDERS.OFFERED_FOR)), toCount)))
  }, [toCount, setOffered])

  return ago ?? undefined
}
