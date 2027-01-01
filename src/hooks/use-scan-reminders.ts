import { planScanReminders } from '@/services/reminders/plan-scan-reminders'
import { askToNotify, notificationState, pickTime } from '@/services/reminders/reminders'
import { minuteOfDay, toRhythm, toTime } from '@/services/reminders/scan-reminder-settings'
import { MMKV_KEYS } from '@/types/mmkv-keys'
import type { NotificationState } from '@/types/reminders'
import { storage } from '@/utils/mmkv/storage'
import { scanReminderRowState } from '@/utils/reminder/scan-reminder-state'
import { formatReminderTime, type ScanReminderRhythm } from '@/utils/reminder/scan-reminder-words'
import { SCAN_REMINDERS_ON } from '@/utils/reminder/scan-reminders-on'
import { useEffect, useRef, useState } from 'react'
import { useMMKVBoolean, useMMKVNumber, useMMKVString } from 'react-native-mmkv'

/** What a tap that turns the switch on came to. */
export type TurnOnResult = 'on' | 'not-allowed'

/**
 * Settings › Scan reminders: what is chosen, shared by every screen that calls this (a change shows in all of them at
 * once), whether Rose may notify, and the row of Settings in the state that is true. Android is asked again whenever
 * `now` changes (useToday: on focus, and when the app comes back), so a change in Android's settings shows without a
 * tap. Whenever any of it changes, the reminders are planned again (planScanReminders()).
 *
 * `smsAccess` is useSmsAccess()'s `granted`: undefined until it is known.
 */
export function useScanReminders(now: Date, smsAccess: boolean | undefined) {
  const [isOn, setOn] = useMMKVBoolean(MMKV_KEYS.REMINDERS.ON, storage)
  const [rhythmValue, setRhythmValue] = useMMKVString(MMKV_KEYS.REMINDERS.RHYTHM, storage)
  const [timeValue, setTimeValue] = useMMKVNumber(MMKV_KEYS.REMINDERS.TIME, storage)
  const [notify, setNotify] = useState<NotificationState>()
  const isTurningOn = useRef(false)
  const on = isOn === true
  const rhythm = toRhythm(rhythmValue)
  const time = toTime(timeValue)

  useEffect(() => {
    if (!SCAN_REMINDERS_ON) return
    let isCurrent = true
    notificationState()
      .catch(() => 'blocked' as const)
      .then((state) => {
        if (isCurrent) setNotify(state)
      })
    return () => {
      isCurrent = false
    }
  }, [now])

  // Settings stays open under Scan reminders, so two of these see each change: planScanReminders() sends the same plan
  // once.
  useEffect(() => {
    if (!SCAN_REMINDERS_ON || notify === undefined || smsAccess === undefined) return
    planScanReminders().catch((error) => console.warn('Scan reminders were not planned', error))
  }, [on, rhythm, time.hour, time.minute, notify, smsAccess])

  /**
   * The switch, turned on. Where Android can still ask, its question: Allow turns it on, Don't allow leaves it off.
   * Where Android no longer asks, it is on all the same, and blocked: nothing is planned until Rose is allowed.
   */
  async function turnOn(): Promise<TurnOnResult | null> {
    if (isTurningOn.current) return null
    isTurningOn.current = true
    try {
      // A state that can't be read is blocked, as on focus: the switch turns on, and the notice says why nothing comes.
      const before = await notificationState().catch(() => 'blocked' as const)
      const after = before === 'ask' ? await askToNotify().catch(() => 'blocked' as const) : before
      setNotify(after)
      if (before === 'ask' && after !== 'allowed') return 'not-allowed'
      setOn(true)
      // The result of a late scan no longer says that reminders exist (#294).
      storage.set(MMKV_KEYS.REMINDERS.EVER_ON, true)
      return 'on'
    } finally {
      isTurningOn.current = false
    }
  }

  function turnOff() {
    setOn(false)
  }

  function chooseRhythm(next: ScanReminderRhythm) {
    setRhythmValue(next)
  }

  /** Android's time picker at the kept time. Closing it changes nothing. */
  async function chooseTime() {
    // A picker that can't open (no activity) keeps the time as it is, and says why in the log.
    const picked = await pickTime(time).catch((error) => {
      console.warn('The time picker did not open', error)
      return null
    })
    if (picked) setTimeValue(minuteOfDay(picked))
  }

  /** Android's question once more, where it asks again; else the state as it is. */
  async function askAgain(): Promise<NotificationState> {
    const state = await askToNotify()
    setNotify(state)
    return state
  }

  return {
    on,
    rhythm,
    time,
    /** "9:00 PM" */
    timeText: formatReminderTime(time.hour, time.minute),
    notify,
    /** On, and Android does not let Rose notify: the screen's notice. */
    blocked: on && (notify === 'blocked' || notify === 'ask'),
    rowState: scanReminderRowState({ on, rhythm, notify, smsAccess }),
    turnOn,
    turnOff,
    chooseRhythm,
    chooseTime,
    askAgain,
  }
}
