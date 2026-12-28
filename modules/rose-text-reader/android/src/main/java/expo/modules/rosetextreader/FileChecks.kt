package expo.modules.rosetextreader

import java.io.DataInputStream
import java.io.EOFException
import java.io.File
import java.io.InputStream
import kotlin.math.max

// What Android 7 and 8 need checked before they open an image. No Android class here, so the unit tests need no device.

/** The most pixels an image takes in memory there, on its way to the size it is wanted in: 64 MB. */
private const val MAX_OPENED_PIXELS = 16_000_000L

private const val PNG_START = 0x8950 // 89 50 4E 47 0D 0A 1A 0A
private const val PNG_END = 0x49454E44 // IEND
private const val JPEG_START = 0xFFD8
private const val JPEG_END = 0xD9

/**
 * Whether the file has the end of its image. BitmapFactory opens one that was cut short, and what is missing is grey or
 * black: half a receipt would pass for all of it. It is known for PNG and JPEG, which screenshots and photos are; any
 * other file passes. What comes after the end does not count: some phones add data of their own.
 */
internal fun hasItsEnd(file: File): Boolean = file.inputStream().buffered().use(::hasItsEnd)

internal fun hasItsEnd(bytes: InputStream): Boolean {
  val input = DataInputStream(bytes)
  return try {
    val start = input.readUnsignedShort()
    when {
      start == JPEG_START -> jpegHasItsEnd(input)
      start == PNG_START -> pngHasItsEnd(input)
      else -> true
    }
  } catch (e: EOFException) {
    false
  }
}

/** A PNG is a row of chunks: length, type, content, checksum. The last one is IEND. */
private fun pngHasItsEnd(input: DataInputStream): Boolean {
  repeat(6) { input.readByte() }
  while (true) {
    val length = input.readInt()
    val type = input.readInt()
    if (length < 0) return false
    input.skipFully(length)
    input.readInt()
    if (type == PNG_END) return true
  }
}

/**
 * A JPEG is a row of segments, each with its length, so the end of a small preview inside one is not taken for the end
 * of the image. After the start of a scan come its pixels, in which FF is followed by 00 or by a restart mark.
 */
private fun jpegHasItsEnd(input: DataInputStream): Boolean {
  var marker = input.nextMarker()
  while (marker != JPEG_END) {
    input.skipFully(input.readUnsignedShort() - 2)
    marker = input.nextMarker()
    // Pixels again: the next real mark ends this scan.
    while (marker == 0x00 || marker in 0xD0..0xD7) marker = input.nextMarker()
  }
  return true
}

/** The byte after the next FF. Several FF may stand before a mark. */
private fun DataInputStream.nextMarker(): Int {
  while (readUnsignedByte() != 0xFF) Unit
  var marker = readUnsignedByte()
  while (marker == 0xFF) marker = readUnsignedByte()
  return marker
}

/** skipBytes may stop early, and says nothing at the end of the file. */
private fun DataInputStream.skipFully(count: Int) {
  var left = count
  while (left > 0) {
    val skipped = skipBytes(left)
    if (skipped > 0) left -= skipped else { readByte(); left -= 1 }
  }
}

/**
 * How many times smaller the image is opened: a half, a quarter… The scale that is wanted lies between two of them, and
 * the larger is taken, unless that one would need too much memory.
 */
internal fun sampleSizeFor(width: Int, height: Int, scale: Double): Int {
  var sample = Integer.highestOneBit(max(1, (1 / scale).toInt()))
  while ((width / sample).toLong() * (height / sample) > MAX_OPENED_PIXELS) sample *= 2
  return sample
}
