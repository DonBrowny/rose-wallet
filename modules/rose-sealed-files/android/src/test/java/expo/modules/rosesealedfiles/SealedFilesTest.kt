package expo.modules.rosesealedfiles

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream

class SealedFilesTest {
  @get:Rule
  val phone = TemporaryFolder()

  private val key = ByteArray(32) { 5 }
  private val plain = ByteArray(2 * PIECE_BYTES + 77) { (it % 251).toByte() }
  private val folder by lazy { File(phone.root, "no_backup/receipts") }

  private fun left() = folder.list().orEmpty().sorted()

  private fun sealInto(file: File) = sealInto(file, plain.size.toLong(), key) { plain.inputStream() }

  @Test
  fun `a file is sealed in a folder that is made for it, and opened in memory and as a file`() {
    val sealed = File(folder, "a").also(::sealInto)
    assertArrayEquals(plain, unsealed(sealed, key))

    val copy = File(phone.root, "copies/b.pdf")
    unsealInto(copy, sealed, key)
    assertArrayEquals(plain, copy.readBytes())
    assertEquals(listOf("a"), left())
  }

  @Test
  fun `one that could not be read to its end leaves no file`() {
    val halfway = object : InputStream() {
      private var given = 0
      override fun read(): Int = if (given++ < PIECE_BYTES + 10) 1 else throw IOException("EIO")
    }
    assertThrows(IOException::class.java) { sealInto(File(folder, "a"), plain.size.toLong(), key) { halfway } }
    assertThrows(FileNotFoundException::class.java) {
      sealInto(File(folder, "b"), 5, key) { File(phone.root, "none").inputStream() }
    }
    assertTrue(folder.isDirectory)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a damaged one leaves no plain part of it`() {
    val sealed = File(folder, "a").also(::sealInto)
    // In the last piece: the ones before it have been opened by then.
    sealed.writeBytes(sealed.readBytes().also { it[it.size - 1] = (it.last() + 1).toByte() })

    val copy = File(folder, "copy")
    assertThrows(UnreadableException::class.java) { unsealInto(copy, sealed, key) }
    assertThrows(UnreadableException::class.java) { unsealed(sealed, key) }
    assertEquals(listOf("a"), left())
  }

  @Test
  fun `what is there already is never written over`() {
    val kept = File(folder, "a").also(::sealInto)
    val before = kept.readBytes()
    assertThrows(IllegalStateException::class.java) { sealInto(kept) }
    assertArrayEquals(before, kept.readBytes())
  }

  @Test
  fun `a place that can't be written is no space`() {
    phone.newFile("no_backup")
    assertThrows(NotWrittenException::class.java) { sealInto(File(folder, "a")) }
  }
}
