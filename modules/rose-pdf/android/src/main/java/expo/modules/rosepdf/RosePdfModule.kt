package expo.modules.rosepdf

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.File

/**
 * The plain copies of receipts, in the app's storage that is never backed up. Not in its cache: when the phone is short
 * of space, Android empties that at any moment.
 */
private const val COPIES_FOLDER = "receipt-copies"

/** Draws the pages of a PDF on the phone, with Android's own PdfRenderer. */
class RosePdfModule : Module() {
  private val pdfs by lazy {
    val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
    OpenPdfs(File(context.noBackupFilesDir, COPIES_FOLDER), AndroidPdf::read)
  }

  override fun definition() = ModuleDefinition {
    Name("RosePdf")

    // How many pages it has, and the size of each in points. The file is a plain copy in the folder above, and is
    // deleted by closePdf, or here when it can't be opened.
    AsyncFunction("openPdf") Coroutine { path: String ->
      orReject {
        val opened = pdfs.open(fileOf(path))
        mapOf("id" to opened.id, "pages" to opened.pages.map(::sizeMap))
      }
    }

    // The first page is 0. The picture is a JPEG in memory: no plain picture is written.
    AsyncFunction("drawPage") Coroutine { id: String, page: Int, width: Int ->
      orReject {
        val drawn = pdfs.draw(id, page, width)
        sizeMap(drawn.size) + mapOf("jpeg" to drawn.jpeg)
      }
    }

    AsyncFunction("closePdf") Coroutine { id: String ->
      orReject { pdfs.close(id) }
    }

    // A copy that is left, because the app was ended first, would stay for good: an invoice that can be read. Not in
    // the background: JavaScript starts after this, so it can't delete a copy that was just made.
    OnCreate {
      runCatching { pdfs.deleteCopies() }
    }

    OnDestroy {
      CoroutineScope(Dispatchers.IO).launch { runCatching { pdfs.closeAll() } }
    }
  }
}

/** A path, or the file:// address that expo-file-system gives. */
private fun fileOf(path: String): File = File(if (path.startsWith("file:")) Uri.parse(path).path ?: "" else path)

private fun sizeMap(size: Size): Map<String, Any> = mapOf("width" to size.width, "height" to size.height)

/** Everything or a named error, also when the memory is not there. The message never has text of the file. */
private inline fun <T> orReject(work: () -> T): T =
  try {
    work()
  } catch (e: CancellationException) {
    throw e
  } catch (e: Throwable) {
    val code = when (e) {
      is NeedsPasswordException -> "NEEDS_PASSWORD"
      is DamagedPdfException -> "DAMAGED"
      is NoSuchPageException -> "NO_SUCH_PAGE"
      is ClosedPdfException -> "CLOSED"
      else -> "READ_FAILED"
    }
    throw CodedException(code, e.message, e)
  }
