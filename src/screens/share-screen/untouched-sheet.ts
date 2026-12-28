/** Whether a share sheet is open that the user has not answered or closed. One for the window: a new share remounts the sheet. */
let isUntouched = false

/**
 * For a sheet as it opens: whether it takes the place of one the user has not touched. A person closes a sheet before
 * sharing again; an app can send one image after the other.
 */
export function takesPlaceOfUntouched(): boolean {
  return isUntouched
}

export function setSheetUntouched(value: boolean): void {
  isUntouched = value
}
