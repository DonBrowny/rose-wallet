package expo.modules.rosesealedfiles

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.EOFException
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.Properties

/** `./gradlew :rose-sealed-files:testDebugUnitTest` in android/, after a prebuild. Not part of `pnpm test`. */
class SealedFormatTest {
  private val key = ByteArray(32) { it.toByte() }
  private val head = 28
  private val extra = 28

  private fun sealed(plain: ByteArray, pieceBytes: Int = 100) =
    ByteArrayOutputStream().also { seal(plain.inputStream(), plain.size.toLong(), it, key, pieceBytes) }.toByteArray()

  private fun opened(sealed: ByteArray, key: ByteArray = this.key): ByteArray =
    ByteArrayOutputStream().also { out ->
      unseal(sealed.inputStream(), sealed.size.toLong(), key) { bytes, count -> out.write(bytes, 0, count) }
    }.toByteArray()

  private fun assertUnreadable(sealed: ByteArray, key: ByteArray = this.key) {
    assertThrows(UnreadableException::class.java) { opened(sealed, key) }
  }

  private fun bytes(count: Int) = ByteArray(count) { (it * 31 / 7).toByte() }

  @Test
  fun `what comes out is what went in, whatever its length`() {
    for (length in listOf(0, 1, 99, 100, 101, 199, 200, 201, 1000, 12_345)) {
      val plain = bytes(length)
      assertArrayEquals("$length bytes", plain, opened(sealed(plain)))
    }
  }

  @Test
  fun `pieces of 1 MB, as the app makes them`() {
    val plain = bytes(2 * PIECE_BYTES + 5)
    val sealed = sealed(plain, PIECE_BYTES)
    assertEquals(plain.size + head + 3 * extra, sealed.size)
    assertArrayEquals(plain, opened(sealed))
  }

  @Test
  fun `the example, which the specs in JavaScript make and open too`() {
    // Gradle runs a module's tests in the module's own folder.
    val example = Properties().apply { File("../format/example.properties").inputStream().use(::load) }
    fun hex(name: String) = example.getProperty(name).chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    var used = 0
    val out = ByteArrayOutputStream()
    val plain = hex("plain")
    val pieceBytes = example.getProperty("pieceBytes").toInt()
    seal(plain.inputStream(), plain.size.toLong(), out, hex("key"), pieceBytes) { count ->
      hex("random").copyOfRange(used, used + count).also { used += count }
    }
    assertArrayEquals(hex("sealed"), out.toByteArray())
    assertArrayEquals(plain, opened(hex("sealed"), hex("key")))
  }

  @Test
  fun `the same file is another one each time, and has nothing of itself in clear`() {
    val plain = "Kaveri Electronics ".repeat(50).toByteArray()
    val sealed = sealed(plain)
    assertFalse(sealed.contentEquals(sealed(plain)))
    assertFalse(String(sealed, Charsets.ISO_8859_1).contains("Kaveri"))
  }

  @Test
  fun `another key opens nothing`() {
    assertUnreadable(sealed(bytes(250)), ByteArray(32) { 9 })
    assertUnreadable(sealed(ByteArray(0)), ByteArray(32) { 9 })
  }

  @Test
  fun `one byte that changed, wherever it is`() {
    val sealed = sealed(bytes(250))
    for (place in sealed.indices) {
      assertUnreadable(sealed.copyOf().also { it[place] = (it[place].toInt() xor 1).toByte() })
    }
  }

  @Test
  fun `a file that was cut short, wherever, or that has something after its end`() {
    val sealed = sealed(bytes(250))
    for (length in 0 until sealed.size) assertUnreadable(sealed.copyOf(length))
    assertUnreadable(sealed + 0)
    assertUnreadable(sealed + ByteArray(extra))
  }

  /** The full pieces of a file: the last one is shorter. */
  private fun ByteArray.piece(place: Int, size: Int = 100 + extra) =
    copyOfRange(head + place * (100 + extra), head + place * (100 + extra) + size)

  @Test
  fun `two pieces that were swapped, one that is missing, and one that is there twice`() {
    val sealed = sealed(bytes(300))
    val start = sealed.copyOf(head)
    val (one, two, three) = List(3) { sealed.piece(it) }
    assertArrayEquals(sealed, start + one + two + three)

    assertUnreadable(start + two + one + three)
    assertUnreadable(start + one + three + two)
    assertUnreadable(start + one + three)
    assertUnreadable(start + one + two)
    assertUnreadable(start + one + one + three)
  }

  @Test
  fun `a head that says there are fewer pieces`() {
    val sealed = sealed(bytes(300))
    val shorter = sealed.copyOf(head + 2 * (100 + extra)).also { it[head - 1] = 2 }
    assertUnreadable(shorter)
  }

  @Test
  fun `a head that asks for more memory than any piece takes`() {
    val sealed = sealed(bytes(10))
    for (first in listOf(0x7F, 0xFF, 0x01)) assertUnreadable(sealed.copyOf().also { it[20] = first.toByte() })
    for (first in listOf(0x7F, 0xFF)) assertUnreadable(sealed.copyOf().also { it[24] = first.toByte() })
  }

  @Test
  fun `a piece of another file that was sealed with the same key`() {
    val (one, other) = listOf(sealed(bytes(300)), sealed(bytes(300)))
    assertUnreadable(one.copyOf(head) + other.piece(0) + one.piece(1) + one.piece(2))
  }

  @Test
  fun `a file that is not as long as it was said to be`() {
    val out = ByteArrayOutputStream()
    assertThrows(EOFException::class.java) { seal(bytes(99).inputStream(), 100, out, key) }
    assertThrows(IOException::class.java) { seal(bytes(101).inputStream(), 100, out, key) }
  }

  @Test
  fun `a failed read is no damaged file, and a failed write says that it was one`() {
    val broken = object : InputStream() {
      override fun read(): Int = throw IOException("EIO")
    }
    val read = assertThrows(IOException::class.java) { unseal(broken, 1000, key) { _, _ -> } }
    assertEquals("EIO", read.message)

    val full = object : OutputStream() {
      override fun write(b: Int): Unit = throw IOException("ENOSPC")
    }
    assertThrows(NotWrittenException::class.java) { seal(bytes(10).inputStream(), 10, full, key) }
  }

  @Test
  fun `how many bytes will come is said beforehand`() {
    var length = -1L
    val sealed = sealed(bytes(250))
    unseal(sealed.inputStream(), sealed.size.toLong(), key, start = { length = it }) { _, _ -> }
    assertEquals(250, length)
  }
}
