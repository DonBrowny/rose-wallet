package expo.modules.roseshare

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Log
import androidx.core.content.IntentCompat
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File
import java.io.InputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

private const val TAG = "RoseShare"
private const val FOLDER = "shared-images"
private const val MAX_BYTES = 20L * 1024 * 1024

/** A file of no known type. BHIM most likely shares its image as one (app.plugin.js). */
private const val UNTYPED = "application/octet-stream"

/**
 * One image of a share, copied into Rose's own files. The right to read the original can end before Rose has read it, so
 * the copy is made as soon as the share arrives: of each image of several at once too, not when its sheet comes. Not in
 * the cache, which Android empties when the phone is full, also while the sheet is open; and in the folder that no backup
 * takes.
 *
 * @param source The address the other app gave, once it has passed every check of sharedImages(). None: Rose won't open it.
 * @property position Which one of the share it is, from 1.
 * @property count How many of the share Rose reads (at most MAX_IMAGES).
 * @property shared How many the other app gave.
 */
internal class SharedImage(
  private val context: Context,
  source: Uri?,
  val position: Int = 1,
  val count: Int = 1,
  val shared: Int = 1,
) {
  val id: String = UUID.randomUUID().toString()

  private val file = File(folder(context), id)
  private val copied = CompletableDeferred<Uri?>()
  private var isDeleted = false
  private var isKept = false
  private var hasLeft = false

  init {
    CoroutineScope(Dispatchers.IO).launch { copied.complete(copy(source)) }
  }

  /** The copy, once it is whole. None when what was shared is no image that Rose can open. */
  suspend fun uri(): Uri? = copied.await()

  /** Its window has closed, or shows another share. The copy goes, now or when JavaScript lets go of it. */
  @Synchronized
  fun leave() {
    hasLeft = true
    if (isKept) kept[id] = this else delete()
  }

  /** JavaScript needs the copy, also when the window goes: the user can have asked to save it. */
  @Synchronized
  fun keep() {
    isKept = true
  }

  /** JavaScript is done with the copy. */
  @Synchronized
  fun letGo() {
    isKept = false
    kept.remove(id)
    if (hasLeft) delete()
  }

  /** Also while the copy is still being made: what is there of it goes, and it ends without one. */
  private fun delete() {
    isDeleted = true
    file.delete()
  }

  private fun copy(source: Uri?): Uri? {
    val isWhole = source != null && try {
      folder(context).mkdirs()
      val input = context.contentResolver.openInputStream(source)
      input != null && input.use { writeTo(file, it) } && isImage(file)
    } catch (e: Exception) {
      // Whatever the other app's provider throws. Its message can hold a file name, so only the kind is logged.
      Log.w(TAG, "The shared image could not be read: ${e.javaClass.simpleName}")
      false
    }
    return synchronized(this) {
      if (isWhole && !isDeleted) return@synchronized Uri.fromFile(file)
      file.delete()
      null
    }
  }

  companion object {
    /** Those that have left and that JavaScript still needs. When the app ends first, deleteLeftovers takes them. */
    private val kept = ConcurrentHashMap<String, SharedImage>()

    /** The share with this id: one that has left, or the one in the window. */
    fun find(id: String): SharedImage? =
      // The window first: a share that leaves it in between is among the kept ones before the next one takes its place.
      ShareActivity.image?.takeIf { it.id == id } ?: kept[id]

    private fun folder(context: Context) = File(context.noBackupFilesDir, FOLDER)

    /** What an app that was killed left behind. Before the first activity, so no share of this start is among it. */
    fun deleteLeftovers(context: Context) {
      folder(context).deleteRecursively()
    }
  }
}

/** What the sender calls it, and no more than that: whether it is an image, `isImage()` finds out from the copy. */
private fun canBeImage(type: String?) = type?.startsWith("image/") == true || type == UNTYPED

/**
 * The images of a share: one (`ACTION_SEND`) or several (`ACTION_SEND_MULTIPLE`, #285), of which Rose takes the first
 * ten (chooseShared()). Each passes the same checks: only a `content://` image that the sender may read itself. Rose reads
 * a `file://` address with its own rights, and an address of some providers too: a sender could name an image there that
 * it may not open. One that fails them keeps its place, and its sheet says it couldn't be opened.
 *
 * Nothing else of the share is read: a text beside the image, as BHIM's promotion, is not about the payment.
 */
internal fun sharedImages(context: Context, intent: Intent): ShareChoice<Uri> {
  val given: List<Uri?> = when {
    !canBeImage(intent.type) -> emptyList()
    intent.action == Intent.ACTION_SEND ->
      listOf(readExtra { IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java) })
    intent.action == Intent.ACTION_SEND_MULTIPLE ->
      readExtra { IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java) }.orEmpty()
    else -> emptyList()
  }
  return chooseShared(given) { it.scheme == ContentResolver.SCHEME_CONTENT && !isReadByRight(context, it) }
}

private fun <T> readExtra(read: () -> T?): T? = try {
  read()
} catch (e: RuntimeException) {
  // The sender put something among the extras that Rose has no class for (BadParcelableException), or a list of
  // something else than addresses.
  Log.w(TAG, "The share could not be read: ${e.javaClass.simpleName}")
  null
}

/**
 * Whether Rose could read the address without a right from the sender: its own provider answers, or one that asks for a
 * permission Rose holds. With READ_SMS that is every picture in the phone's messages (`content://mms/part/7`).
 *
 * Android takes what is before the last "@" of the authority for a user of the phone, and looks up the rest, after it has
 * decoded the address: so this does the same. `Uri.getHost()` would miss an encoded "@".
 *
 * Public: rose-camera asks it about a chosen file.
 */
fun isReadByRight(context: Context, uri: Uri): Boolean {
  val authority = uri.authority?.substringAfterLast('@') ?: return false
  val provider = context.packageManager.resolveContentProvider(authority, PackageManager.GET_URI_PERMISSION_PATTERNS)
    ?: return false
  if (provider.packageName == context.packageName) return true
  // A provider can ask for another permission for a part of its addresses.
  val forPath = provider.pathPermissions.orEmpty().filter { it.match(uri.path) }.map { it.readPermission }
  return (forPath + provider.readPermission).filterNotNull()
    .any { context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
}

/** False when it is larger than Rose takes. The size a provider tells need not be true, so the bytes are counted. */
private fun writeTo(file: File, input: InputStream): Boolean {
  file.outputStream().use { output ->
    val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
    var total = 0L
    while (true) {
      val count = input.read(buffer)
      if (count < 0) return true
      total += count
      if (total > MAX_BYTES) return false
      output.write(buffer, 0, count)
    }
  }
}

/** Reads the size only, not the picture. */
private fun isImage(file: File): Boolean {
  val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeFile(file.path, options)
  return options.outWidth > 0 && options.outHeight > 0
}
