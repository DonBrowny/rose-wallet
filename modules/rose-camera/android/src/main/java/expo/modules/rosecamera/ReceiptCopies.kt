package expo.modules.rosecamera

import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID

/** Also in res/xml/receipt_copies.xml, and RECEIPT_COPIES_FOLDER in src/services/receipts. */
private const val RECEIPT_COPIES_FOLDER = "receipt-copies"

private const val PREFERENCES = "rose_camera"
private const val PHOTO = "photo"

/** Lets the camera app write a photo into the folder. */
class ReceiptCopiesProvider : FileProvider()

/**
 * The plain files of receipts, until they are stored encrypted: a photo from the camera, and the copy of a chosen file.
 * In the app's storage that is never backed up. Not in its cache: when the phone is short of space, Android empties that
 * at any moment. Whoever asks for a file here moves it or deletes it, and each start of the app empties the folder.
 *
 * One file outlives a start: the photo that the camera was asked for when Android ended Rose. Its name is noted before
 * the camera opens, and it stays until takeWaitingPhoto() has given it, for a week at most (Leftovers.kt).
 */
internal class ReceiptCopies(private val context: Context) {
  private val folder = File(context.noBackupFilesDir, RECEIPT_COPIES_FOLDER)
  private val preferences
    get() = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

  /** The photo that the camera is asked for, or was when Rose ended. */
  var expectedPhoto: File?
    get() = preferences.getString(PHOTO, null)?.let { File(folder, it) }
    set(photo) {
      // Written before the camera opens: Rose can be ended from then on.
      preferences.edit().putString(PHOTO, photo?.name).commit()
    }

  /** A place in the folder with a name that nothing else has. No file is there yet. */
  fun newFile(): File {
    folder.mkdirs()
    return File(folder, UUID.randomUUID().toString())
  }

  /** The address another app is given for a file in the folder. It opens it only with a right from Rose. */
  fun addressOf(file: File): Uri = FileProvider.getUriForFile(context, "${context.packageName}.receiptcopies", file)

  /** The file at a `file://` address, when it is in the folder. */
  fun find(uri: Uri): File? =
    uri.takeIf { it.scheme == "file" }?.path?.let(::File)?.canonicalFile?.takeIf { it.parentFile == folder.canonicalFile }

  /** Before the first activity, so nothing of this start is among it. */
  fun deleteLeftovers() {
    deleteLeftovers(folder, expectedPhoto, System.currentTimeMillis())
  }
}
