package expo.modules.rosecamera

import java.io.File
import kotlin.math.abs

/** How long a photo waits for Rose to be opened again. */
internal const val PHOTO_WAITS_MS = 7L * 24 * 60 * 60 * 1000

/**
 * Whether the photo that waits is there. Until it is, it stays expected: the camera can still be open when Rose starts
 * again behind it, for an image that another app shares.
 */
internal fun isWritten(photo: File): Boolean = photo.length() > 0

/**
 * Empties the folder of plain copies. `awaited` stays: the photo that the camera was asked for when Android ended Rose.
 * One that nobody has taken for a week goes too, so that no plain photo is left for good. Either way of the clock: a
 * phone's time can be put back.
 */
internal fun deleteLeftovers(folder: File, awaited: File?, now: Long) {
  for (file in folder.listFiles().orEmpty()) {
    val isAwaited = file == awaited && abs(now - file.lastModified()) < PHOTO_WAITS_MS
    if (!isAwaited) file.deleteRecursively()
  }
}
