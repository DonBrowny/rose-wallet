package expo.modules.rosepdf

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import java.io.Closeable
import java.io.File
import java.io.FileNotFoundException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

// Which PDFs are open, and the order of the work on them. No Android class here, so the unit tests need no device.

/**
 * Far above any receipt. A small file can name one page a million times, and the list of their sizes alone would take
 * all of the app's memory.
 */
internal const val MAX_PAGES = 2000

/** The pages of one open PDF. Only one of them can be open at a time, in Android too. */
internal interface PdfPages : Closeable {
  val count: Int

  /** In points. Android 15 and later give 0 by 0 for a page that can't be read; before that it throws. */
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

  // Only read and written while it is this class's turn, as `entries` gets a new one only then.
  private var hasEnded = false

  suspend fun open(file: File): OpenedPdf = withContext(oneAtATime) {
    // It is deleted later, so it can't be any file: not the one the user chose, and not the one Rose keeps.
    require(file.canonicalFile.parentFile == copies.canonicalFile) { "The file is not in the folder of plain copies" }
    if (!file.isFile) throw FileNotFoundException("There is no such file")

    var pages: PdfPages? = null
    try {
      // The app is going: nobody would close this one.
      if (hasEnded) throw ClosedPdfException()
      if (!hasItsEnd(file)) throw DamagedPdfException("The file has no end")
      pages = read(file)
      if (pages.count < 1) throw DamagedPdfException("The file has no pages")
      check(pages.count <= MAX_PAGES) { "The file has ${pages.count} pages, more than $MAX_PAGES" }
      val sizes = List(pages.count) { sizeOf(pages, it) }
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
    // Nobody else knows the entry any more, so this goes on also when whoever asked has gone.
    withContext(NonCancellable + oneAtATime) {
      if (entry != null) close(entry)
    }
  }

  /** Closes every PDF, and lets none be opened after it: for the end of the app. */
  suspend fun closeAll() {
    for (entry in entries.values) entry.isClosed = true
    withContext(NonCancellable + oneAtATime) {
      hasEnded = true
      for (id in entries.keys.toList()) {
        val entry = entries.remove(id) ?: continue
        entry.isClosed = true
        // One that can't be closed keeps no other open.
        runCatching { close(entry) }
      }
    }
  }

  /** What a start of the app does: a copy that is left then belongs to nobody. */
  fun deleteCopies() {
    copies.deleteRecursively()
  }

  private fun sizeOf(pages: PdfPages, page: Int): Size {
    val size = pages.sizeOf(page)
    if (size.width < 1 || size.height < 1) throw DamagedPdfException("Page $page can't be read")
    return size
  }

  private fun close(entry: Entry) {
    try {
      entry.pages.close()
    } finally {
      entry.file.delete()
    }
  }
}
