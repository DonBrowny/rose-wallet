import { Directory, Paths } from 'expo-file-system'

/** The kept screenshots, encrypted. */
export const SCREENSHOTS_FOLDER = 'screenshots'
/** Smaller copies on their way into the first one: COPIES_FOLDER in RoseTextReaderModule.kt. */
export const IMAGE_COPIES_FOLDER = 'image-copies'
/** An image another app shares, while Rose's sheet is open (#216): FOLDER in SharedImage.kt. */
export const SHARED_IMAGES_FOLDER = 'shared-images'

/**
 * Android's folder for files that no backup takes: neither the one to the user's Google account nor a move to a new
 * phone. Screenshots would fill the 25 MB an app may back up, and then nothing is backed up, the database included. It
 * is beside the app's files, and Android empties it only with the app's data (the cache it empties at any moment).
 */
export function noBackupDirectory(): Directory {
  // expo-file-system has no name for it.
  return new Directory(Paths.document.uri.replace(/files\/?$/, 'no_backup'))
}

/**
 * Deletes every image of the app's, whole folders at a time. The kept screenshots go last: when a copy can't be deleted,
 * they are all still there.
 */
export function removeAllScreenshots(): void {
  for (const name of [IMAGE_COPIES_FOLDER, SHARED_IMAGES_FOLDER, SCREENSHOTS_FOLDER]) {
    const folder = new Directory(noBackupDirectory(), name)
    if (folder.exists) folder.delete()
  }
}
