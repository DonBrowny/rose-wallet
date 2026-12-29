import { MMKV_KEYS } from '@/types/mmkv-keys'
import { storage } from '@/utils/mmkv/storage'

/** For how long something that Rose did by itself, and nobody answered, has the next share wait for the user. */
export const UNANSWERED_FOR = 10 * 60 * 1000

/** Whether a share sheet is open that the user has not answered or closed. One for the window: a new share remounts the sheet. */
let isUntouched = false

/**
 * For a sheet as it opens: whether Rose has to leave it to the user, because the last one was not answered. It is still
 * open, or it said "Added" and its window went a moment ago, which another app can do by opening one of its own. A person
 * closes a sheet before sharing again; an app can send one image after the other.
 */
export function followsUnanswered(): boolean {
  if (isUntouched) return true
  const doneAt = storage.getNumber(MMKV_KEYS.SHARE.UNANSWERED_AT)
  // Either way: the phone's clock can be set back.
  return doneAt !== undefined && Math.abs(Date.now() - doneAt) < UNANSWERED_FOR
}

export function sheetOpened(): void {
  isUntouched = true
}

/** Rose added or changed something before the user said anything. Saved, because the app can be ended with its window. */
export function roseActedAlone(): void {
  if (isUntouched) storage.set(MMKV_KEYS.SHARE.UNANSWERED_AT, Date.now())
}

/** The user answered something in the sheet, or closed it. */
export function sheetAnswered(): void {
  isUntouched = false
  storage.remove(MMKV_KEYS.SHARE.UNANSWERED_AT)
}

/** The window went without a word of the user: to the home screen, or under another app's. */
export function windowGone(): void {
  isUntouched = false
}
