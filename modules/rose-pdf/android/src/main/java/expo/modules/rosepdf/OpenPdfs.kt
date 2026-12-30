package expo.modules.rosepdf

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.Closeable
import java.io.File
import java.io.FileNotFoundException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

// Which PDFs are open, and the order of the work on them. No Android class here, so the unit tests need no device.

/** The pages of one open PDF. Only one of them can be open at a time, in Android too. */
internal interface PdfPages : Closeable {
  val count: Int

  /** In points. */
  fun sizeOf(page: Int): Size

  fun draw(page: Int, size: Size): ByteArray
}

internal class NeedsPasswordException(cause: Throwable? = null) : Exception("The file needs a password", cause)

internal class DamagedPdfException(message: String, cause: Throwable? = null) : Exception(message, cause)

internal class NoSuchPageException(page: Int, count: Int) : Exception("There is no page $page: the file has $count")

internal class ClosedPdfException : Exception("The file is closed")

internal class OpenedPdf(val id: String, val pages: List<Size>)

internal class DrawnPage(val jpeg: ByteArray, val size: Size)

/**
 * The PDFs that are open, each a plain copy in the folder `copies`. A copy that is opened belongs to this class: it is
 * deleted when the PDF is closed, and at once when it can't be opened.
 */
internal class OpenPdfs(private val copies: File, private val read: (File) -> PdfPages) {
  private class Entry(val file: File, val pages: PdfPages, val sizes: List<Size>) {
    @Volatile
    var isClosed = false
  }

  // Off the main thread, and one page at a time for all of them: each picture takes up to 32 MB.
  private val oneAtATime = Dispatchers.IO.limitedParallelism(1)
  private val entries = ConcurrentHashMap<String, Entry>()

  suspend fun open(file: File): OpenedPdf = withContext(oneAtATime) {
    // It is deleted later, so it can't be any file: not the one the user chose, and not the one Rose keeps.
    require(file.canonicalFile.parentFile == copies.canonicalFile) { "The file is not in the folder of plain copies" }
    if (!file.isFile) throw FileNotFoundException("There is no such file")

    var pages: PdfPages? = null
    try {
      if (!hasItsEnd(file)) throw DamagedPdfException("The file has no end")
      pages = read(file)
      if (pages.count == 0) throw DamagedPdfException("The file has no pages")
      val sizes = List(pages.count, pages::sizeOf)
      val id = UUID.randomUUID().toString()
      entries[id] = Entry(file, pages, sizes)
      OpenedPdf(id, sizes)
    } catch (e: Throwable) {
      try {
        pages?.close()
      } finally {
        file.delete()
      }
      throw e
    }
  }

  suspend fun draw(id: String, page: Int, width: Int): DrawnPage {
    val entry = entries[id] ?: throw ClosedPdfException()
    return withContext(oneAtATime) {
      // It may have been closed while this page waited for its turn.
      if (entry.isClosed) throw ClosedPdfException()
      val pageSize = entry.sizes.getOrNull(page) ?: throw NoSuchPageException(page, entry.sizes.size)
      val size = pictureSize(pageSize, width)
      DrawnPage(entry.pages.draw(page, size), size)
    }
  }

  /**
   * The page that is being drawn is finished first; those that wait are not drawn any more. The copy is gone when this
   * returns, also for the second of two calls.
   */
  suspend fun close(id: String) {
    val entry = entries.remove(id)
    entry?.isClosed = true
    withContext(oneAtATime) {
      if (entry != null) close(entry)
    }
  }

  suspend fun closeAll() {
    for (id in entries.keys.toList()) close(id)
  }

  /** What a start of the app does: a copy that is left then belongs to nobody. */
  fun deleteCopies() {
    copies.deleteRecursively()
  }

  private fun close(entry: Entry) {
    try {
      entry.pages.close()
    } finally {
      entry.file.delete()
    }
  }
}
