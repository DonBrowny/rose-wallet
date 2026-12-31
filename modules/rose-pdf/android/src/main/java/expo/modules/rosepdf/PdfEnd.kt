package expo.modules.rosepdf

import java.io.File
import java.io.RandomAccessFile
import kotlin.math.min

/** How far from the end of the file its last mark may be: other programs add a few bytes after it. */
private const val END_LENGTH = 1024

/** "startxref", the place of the file's table, and the last mark. */
private val END = Regex("""startxref\s+(\d+)\s+%%EOF""")

/**
 * Whether the file has the end of a PDF. Readers rebuild one that was cut short and may show what is there: half an
 * invoice would pass for all of it. A PDF made for the web has an end mark near its start too, with 0 for the place.
 */
internal fun hasItsEnd(file: File): Boolean {
  val end = RandomAccessFile(file, "r").use { opened ->
    val bytes = ByteArray(min(opened.length(), END_LENGTH.toLong()).toInt())
    opened.seek(opened.length() - bytes.size)
    opened.readFully(bytes)
    String(bytes, Charsets.ISO_8859_1)
  }
  val last = END.findAll(end).lastOrNull() ?: return false
  return last.groupValues[1].any { it != '0' }
}
