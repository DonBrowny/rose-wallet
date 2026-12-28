package expo.modules.rosetextreader

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** `./gradlew :rose-text-reader:testDebugUnitTest` in android/, after a prebuild. Not part of `pnpm test`. */
class FileChecksTest {
  // Gradle runs a module's tests in the module's own folder.
  private val images = File("../../../.maestro/files/screenshots")
  private val png = File(images, "rose-test-gpay-person.png").readBytes()
  private val jpeg = File(images, "rose-test-turned.jpg").readBytes()

  private fun hasItsEnd(bytes: ByteArray) = hasItsEnd(bytes.inputStream())

  @Test
  fun `a whole file has its end, also with data of the phone after it`() {
    for (whole in listOf(png, jpeg)) {
      assertTrue(hasItsEnd(whole))
      assertTrue(hasItsEnd(whole + ByteArray(5000) { it.toByte() }))
    }
  }

  @Test
  fun `a file that was cut short has none, wherever it was cut`() {
    for (whole in listOf(png, jpeg)) {
      for (percent in 0..99) {
        val part = whole.copyOf(whole.size / 100 * percent)
        assertFalse("$percent % of ${whole.size} bytes", hasItsEnd(part))
      }
      assertFalse(hasItsEnd(whole.copyOf(whole.size - 1)))
    }
  }

  @Test
  fun `the end of a small preview inside a photo is not the end of the photo`() {
    val preview = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 0xD9.toByte())
    // A segment of its own (APP2): its length counts the two bytes of the length.
    val segment = byteArrayOf(0xFF.toByte(), 0xE2.toByte(), 0, (preview.size + 2).toByte()) + preview
    val photo = jpeg.copyOf(2) + segment + jpeg.copyOfRange(2, jpeg.size)

    assertTrue(hasItsEnd(photo))
    assertFalse(hasItsEnd(photo.copyOf(photo.size / 2)))
  }

  @Test
  fun `a damaged PNG does not send it past the file`() {
    val damaged = png.clone()
    // The length of the first chunk, below zero.
    damaged[8] = 0xFF.toByte()
    assertFalse(hasItsEnd(damaged))
  }

  @Test
  fun `it does not know other kinds of file, and lets them pass`() {
    assertTrue(hasItsEnd("GIF89a".toByteArray()))
  }

  @Test
  fun `the committed half of a receipt has none`() {
    assertFalse(hasItsEnd(File(images, "rose-test-cut-short.png")))
  }

  @Test
  fun `a receipt is opened at its own size, a large photo smaller`() {
    assertEquals(1, sampleSizeFor(1080, 3217, 1.0))
    // 12 megapixels: opened whole, 48 MB.
    assertEquals(1, sampleSizeFor(4000, 3000, 0.816))
    // 24 megapixels would take 96 MB, although the scale alone asks for no step.
    assertEquals(2, sampleSizeFor(6000, 4000, 0.577))
    assertEquals(4, sampleSizeFor(8660, 5774, 0.2))
    // A copy that is much smaller than the image.
    assertEquals(2, sampleSizeFor(1080, 2400, 0.5))
  }
}
