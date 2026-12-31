package expo.modules.rosesealedfiles

import java.io.DataInputStream
import java.io.EOFException
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.nio.ByteBuffer
import java.security.SecureRandom
import javax.crypto.BadPaddingException
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

// A sealed file: any file, encrypted in pieces, so that a large one is never in memory as a whole. AES-256-GCM.
//
//   head    28 bytes   "RSF1"
//                      16 random bytes: which file this is
//                      how long a piece is, in plain bytes (a 4-byte number, the high byte first)
//                      how many pieces there are (the same)
//   piece   for each   12 random bytes: its nonce
//                      its plain bytes, encrypted: all pieces are full but the last, which has the rest
//                      16 bytes: its tag
//
// The tag of a piece covers the whole head and the piece's place too (a 4-byte number, from 0). So a piece that was
// changed, that stands in another place or that comes from another file does not open, and neither does any piece when
// the number of pieces in the head was changed. A file of no bytes has one piece of none.
//
// The same format is written in JavaScript for the specs, src/test-utils/sealed-files.ts. Both read and write
// format/example.properties. A change of the format needs a new name in the head, and the old one stays readable: files
// that were sealed before are the only copy of what is in them.
//
// No Android class here, so the unit tests need no device.

/** 1 MB: two buffers of it are in memory at a time. */
internal const val PIECE_BYTES = 1024 * 1024

private val NAME = "RSF1".toByteArray()
private const val ID_BYTES = 16
private const val HEAD_BYTES = 4 + ID_BYTES + 4 + 4
private const val NONCE_BYTES = 12
private const val TAG_BYTES = 16
private const val PIECE_EXTRA = NONCE_BYTES + TAG_BYTES

/** It can never be opened: cut short, changed, not a sealed file, or sealed with another key. */
internal class UnreadableException(message: String, cause: Throwable? = null) : Exception(message, cause)

/** It could not be written. The file is the app's own, so that is a phone with no room. */
internal class NotWrittenException(cause: IOException) : Exception("Not all of it was written", cause)

/** So many random bytes. */
internal typealias Random = (Int) -> ByteArray

private val secureRandom = SecureRandom()
internal val secureBytes: Random = { count -> ByteArray(count).also(secureRandom::nextBytes) }

private fun pieceCount(plainBytes: Long, pieceBytes: Int): Long = maxOf(1, (plainBytes + pieceBytes - 1) / pieceBytes)

/** Seals `length` bytes: `plain` has to have exactly that many. `pieceBytes` and `random` are for the tests. */
internal fun seal(
  plain: InputStream,
  length: Long,
  sealed: OutputStream,
  key: ByteArray,
  pieceBytes: Int = PIECE_BYTES,
  random: Random = secureBytes
) {
  val count = Math.toIntExact(pieceCount(length, pieceBytes))
  val head = ByteBuffer.allocate(HEAD_BYTES).put(NAME).put(random(ID_BYTES)).putInt(pieceBytes).putInt(count).array()
  writing { sealed.write(head) }

  val input = DataInputStream(plain)
  val piece = ByteArray(minOf(length, pieceBytes.toLong()).toInt())
  val out = ByteArray(piece.size + PIECE_EXTRA)
  var left = length
  for (place in 0 until count) {
    val size = minOf(left, pieceBytes.toLong()).toInt()
    input.readFully(piece, 0, size)
    val nonce = random(NONCE_BYTES)
    nonce.copyInto(out)
    val written = cipher(Cipher.ENCRYPT_MODE, key, nonce, head, place).doFinal(piece, 0, size, out, NONCE_BYTES)
    writing { sealed.write(out, 0, NONCE_BYTES + written) }
    left -= size
  }
  if (input.read() >= 0) throw IOException("The file grew while it was read")
}

/**
 * Opens a sealed file of `length` bytes. Each piece is checked before `take` gets it, in their order: when this throws,
 * what was taken before is no whole file, and has to be thrown away. `start` hears first how many bytes will come.
 */
internal fun unseal(
  sealed: InputStream,
  length: Long,
  key: ByteArray,
  start: (plainBytes: Long) -> Unit = {},
  take: (bytes: ByteArray, count: Int) -> Unit
) {
  val input = DataInputStream(sealed)
  try {
    val head = ByteArray(HEAD_BYTES).also(input::readFully)
    val (pieceBytes, count) = ByteBuffer.wrap(head).run {
      val name = ByteArray(NAME.size).also(::get)
      if (!name.contentEquals(NAME)) throw UnreadableException("Not a sealed file")
      position(NAME.size + ID_BYTES)
      int to int
    }
    if (pieceBytes !in 1..PIECE_BYTES || count < 1) throw UnreadableException("A head that says nothing")
    // Before a byte is opened: the length of the file has to be that of so many pieces.
    val plainBytes = length - HEAD_BYTES - count.toLong() * PIECE_EXTRA
    if (plainBytes < 0 || pieceCount(plainBytes, pieceBytes) != count.toLong()) {
      throw UnreadableException("Not as long as its pieces")
    }
    start(plainBytes)

    val largest = minOf(plainBytes, pieceBytes.toLong()).toInt()
    val piece = ByteArray(largest + PIECE_EXTRA)
    val out = ByteArray(largest)
    var left = plainBytes
    for (place in 0 until count) {
      val size = minOf(left, pieceBytes.toLong()).toInt()
      input.readFully(piece, 0, size + PIECE_EXTRA)
      val opened = try {
        cipher(Cipher.DECRYPT_MODE, key, piece.copyOf(NONCE_BYTES), head, place)
          .doFinal(piece, NONCE_BYTES, size + TAG_BYTES, out, 0)
      } catch (e: BadPaddingException) {
        throw UnreadableException("Piece $place is not what was sealed", e)
      }
      take(out, opened)
      left -= size
    }
  } catch (e: EOFException) {
    throw UnreadableException("The file ends too early", e)
  }
}

private fun cipher(mode: Int, key: ByteArray, nonce: ByteArray, head: ByteArray, place: Int): Cipher =
  Cipher.getInstance("AES/GCM/NoPadding").apply {
    init(mode, SecretKeySpec(key, "AES"), GCMParameterSpec(TAG_BYTES * 8, nonce))
    updateAAD(head)
    updateAAD(ByteBuffer.allocate(4).putInt(place).array())
  }

internal inline fun <T> writing(work: () -> T): T =
  try {
    work()
  } catch (e: IOException) {
    throw NotWrittenException(e)
  }
