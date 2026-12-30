package expo.modules.rosecamera

import java.io.IOException
import java.io.InputStream
import java.io.OutputStream

// What may come in as a receipt. No Android class here, so the unit tests need no device.

/** Why a file can't be kept. JavaScript gets the name (ReceiptFileErrorCode in src/types/receipt-file.ts). */
internal enum class Refusal { TOO_LARGE, NOT_IMAGE_OR_PDF, UNREADABLE, NO_SPACE, FORBIDDEN_ADDRESS }

internal class RefusedException(val refusal: Refusal, cause: Throwable? = null) : Exception(refusal.name, cause)

/** A photo is any image. */
internal enum class FileKind { PHOTO, PDF }

/** Readers of PDFs take one whose header is anywhere in its first 1024 bytes, and some files have a few before it. */
internal const val HEAD_BYTES = 1024

private val PDF_HEADER = "%PDF-".toByteArray()

/** The first bytes of the kinds of image that phones make and shops send. Android may read others too. */
private val IMAGE_STARTS = listOf(
  byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte()), // JPEG
  byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A), // PNG
  "GIF8".toByteArray(),
  byteArrayOf(0x49, 0x49, 0x2A, 0x00), // TIFF, and the raw photos that are made like it
  byteArrayOf(0x4D, 0x4D, 0x00, 0x2A),
)

/** HEIF and AVIF. An MP4 video starts in the same way, with another name. */
private val HEIF_BRANDS = setOf("heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1", "avif", "avis")

/**
 * What a file's first bytes say it is. None: they are of no kind known here, and only Android can tell whether it is an
 * image. An image comes first: the notes inside one can have a PDF's header.
 */
internal fun kindOf(head: ByteArray): FileKind? = when {
  startsLikeImage(head) -> FileKind.PHOTO
  head.indexOf(PDF_HEADER) in 0..HEAD_BYTES -> FileKind.PDF
  else -> null
}

private fun startsLikeImage(head: ByteArray): Boolean {
  if (IMAGE_STARTS.any { head.hasAt(0, it) }) return true
  if (head.hasAt(0, "RIFF".toByteArray())) return head.hasAt(8, "WEBP".toByteArray())
  return head.hasAt(4, "ftyp".toByteArray()) && head.size >= 12 && String(head, 8, 4, Charsets.ISO_8859_1) in HEIF_BRANDS
}

private fun ByteArray.hasAt(start: Int, bytes: ByteArray): Boolean =
  size >= start + bytes.size && bytes.indices.all { this[start + it] == bytes[it] }

private fun ByteArray.indexOf(bytes: ByteArray): Int = (0..size - bytes.size).firstOrNull { hasAt(it, bytes) } ?: -1

/** Up to HEAD_BYTES. One read can give fewer than there are. */
internal fun headOf(input: InputStream): ByteArray {
  val head = ByteArray(HEAD_BYTES)
  var length = 0
  while (length < head.size) {
    val count = input.read(head, length, head.size - length)
    if (count < 0) break
    length += count
  }
  return head.copyOf(length)
}

/**
 * Copies everything, and gives how many bytes that were. The size another app tells need not be true, so they are
 * counted, and it stops at the first one over the limit. A failed read is the other app's; a failed write is a phone
 * with no room, as the file is Rose's own.
 */
internal fun copyUpTo(maxBytes: Long, input: InputStream, output: OutputStream): Long {
  val buffer = ByteArray(64 * 1024)
  var total = 0L
  while (true) {
    val count = try {
      input.read(buffer)
    } catch (e: Exception) {
      throw RefusedException(Refusal.UNREADABLE, e)
    }
    if (count < 0) return total
    total += count
    if (total > maxBytes) throw RefusedException(Refusal.TOO_LARGE)
    try {
      output.write(buffer, 0, count)
    } catch (e: IOException) {
      throw RefusedException(Refusal.NO_SPACE, e)
    }
  }
}

/** How many times smaller an image is opened to see that it can be: a half, a quarter… until it has a megapixel. */
internal fun trialSampleSize(width: Int, height: Int): Int {
  var sample = 1
  while ((width / sample).toLong() * (height / sample) > 1_000_000) sample *= 2
  return sample
}
