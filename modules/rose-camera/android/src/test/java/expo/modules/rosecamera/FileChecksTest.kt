package expo.modules.rosecamera

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream

/** `./gradlew :rose-camera:testDebugUnitTest` in android/, after a prebuild. Not part of `pnpm test`. */
class FileChecksTest {
  // Gradle runs a module's tests in the module's own folder.
  private val files = File("../../../.maestro/files/receipts")

  private fun kindOfFile(name: String) = File(files, name).inputStream().use { kindOf(headOf(it)) }

  private fun bytes(vararg parts: Any) = parts.fold(ByteArray(0)) { all, part ->
    all + if (part is String) part.toByteArray(Charsets.ISO_8859_1) else byteArrayOf((part as Int).toByte())
  }

  private fun refusal(work: () -> Unit) = assertThrows(RefusedException::class.java, work).refusal

  @Test
  fun `a photo and a PDF are known by their first bytes, whatever the name says`() {
    assertEquals(FileKind.PHOTO, kindOfFile("rose-receipt-front.jpg"))
    assertEquals(FileKind.PHOTO, kindOfFile("rose-receipt-turned.jpg"))
    assertEquals(FileKind.PDF, kindOfFile("rose-receipt-invoice.pdf"))
    assertEquals(FileKind.PDF, kindOfFile("rose-receipt-password.pdf"))
    // An image whose name ends in .pdf, and a text whose name does.
    assertEquals(FileKind.PHOTO, kindOfFile("rose-receipt-image.pdf"))
    assertNull(kindOfFile("rose-receipt-neither.pdf"))
    assertNull(kindOfFile("rose-receipt-empty.jpg"))
  }

  @Test
  fun `the other images that phones make are known too`() {
    val images = listOf(
      bytes(0x89, "PNG\r\n", 0x1A, "\n"),
      bytes("GIF89a"),
      bytes("RIFF", 1, 2, 3, 4, "WEBPVP8 "),
      bytes(0, 0, 0, 24, "ftypheic"),
      bytes(0, 0, 0, 24, "ftypmif1"),
      bytes(0, 0, 0, 24, "ftypavif"),
      bytes("II*", 0),
      bytes("MM", 0, "*")
    )
    for (image in images) assertEquals(FileKind.PHOTO, kindOf(image))
  }

  @Test
  fun `a video and a sound are no image, although they start like one`() {
    assertNull(kindOf(bytes(0, 0, 0, 24, "ftypisom")))
    assertNull(kindOf(bytes("RIFF", 1, 2, 3, 4, "WAVEfmt ")))
    // Cut off before the name.
    assertNull(kindOf(bytes(0, 0, 0, 24, "ftyp")))
    assertNull(kindOf(bytes("RIFF")))
  }

  @Test
  fun `a PDF may have a few bytes before its header, within the first 1024`() {
    assertEquals(FileKind.PDF, kindOf(bytes(0xEF, 0xBB, 0xBF, "\n%PDF-1.7")))
    assertEquals(FileKind.PDF, headKind(" ".repeat(HEAD_BYTES - 5) + "%PDF-1.7"))
    assertNull(headKind(" ".repeat(HEAD_BYTES - 4) + "%PDF-1.7"))
  }

  private fun headKind(text: String) = kindOf(headOf(text.byteInputStream()))

  @Test
  fun `an image with the header of a PDF in its notes is an image`() {
    assertEquals(FileKind.PHOTO, kindOf(bytes(0xFF, 0xD8, 0xFF, 0xFE, "%PDF-1.7")))
  }

  @Test
  fun `the first bytes are read whole from an app that gives them one at a time`() {
    val content = ByteArray(3000) { it.toByte() }
    assertArrayEquals(content.copyOf(HEAD_BYTES), headOf(OneAtATime(content)))
    assertArrayEquals(content.copyOf(10), headOf(OneAtATime(content.copyOf(10))))
  }

  /** `available()` says there is one byte: an app can tell any size. */
  private class OneAtATime(bytes: ByteArray) : InputStream() {
    private val bytes = bytes.inputStream()
    override fun read() = bytes.read()
    override fun read(buffer: ByteArray, start: Int, length: Int) = bytes.read(buffer, start, minOf(length, 1))
    override fun available() = 1
  }

  @Test
  fun `the bytes are counted, and one over the limit is refused`() {
    val content = ByteArray(200_000) { it.toByte() }
    val copy = ByteArrayOutputStream()
    assertEquals(200_000L, copyUpTo(200_000, OneAtATime(content), copy))
    assertArrayEquals(content, copy.toByteArray())

    assertEquals(Refusal.TOO_LARGE, refusal { copyUpTo(199_999, OneAtATime(content), ByteArrayOutputStream()) })
  }

  @Test
  fun `it stops at the limit, also when the other app never stops`() {
    var read = 0L
    val endless = object : InputStream() {
      override fun read() = 0
      override fun read(buffer: ByteArray, start: Int, length: Int) = length.also { read += it }
    }
    assertEquals(Refusal.TOO_LARGE, refusal { copyUpTo(1_000_000, endless, ByteArrayOutputStream()) })
    assertTrue("$read bytes were read", read < 1_100_000)
  }

  @Test
  fun `a read that fails is the other app's, a write that fails is a full phone`() {
    val broken = object : InputStream() {
      override fun read(): Int = throw IOException("gone")
    }
    // What a provider throws need not be an IOException.
    val hostile = object : InputStream() {
      override fun read(): Int = throw IllegalStateException()
    }
    val full = object : OutputStream() {
      override fun write(byte: Int) = throw IOException("No space left on device")
    }
    assertEquals(Refusal.UNREADABLE, refusal { copyUpTo(10, broken, ByteArrayOutputStream()) })
    assertEquals(Refusal.UNREADABLE, refusal { copyUpTo(10, hostile, ByteArrayOutputStream()) })
    assertEquals(Refusal.NO_SPACE, refusal { copyUpTo(10, "abc".byteInputStream(), full) })
  }

  @Test
  fun `an image is tried at about a megapixel at most`() {
    assertEquals(1, trialSampleSize(1000, 1000))
    // 12 and 200 megapixels.
    assertEquals(4, trialSampleSize(4000, 3000))
    assertEquals(16, trialSampleSize(16320, 12240))
    // More pixels than an Int counts.
    assertEquals(128, trialSampleSize(100_000, 100_000))
  }
}
