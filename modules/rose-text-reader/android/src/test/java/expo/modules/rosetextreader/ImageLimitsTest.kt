package expo.modules.rosetextreader

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class ImageLimitsTest {
  private fun ImageLimits.sizeOf(width: Int, height: Int): Pair<Int, Int> =
    scaleFor(width, height).let { scaled(width, it) to scaled(height, it) }

  /** As a receipt is stored (src/services/receipts/store-receipt.ts). */
  private val receipt = ImageLimits(maxPixels = 4_000_000, maxSide = 4096)

  @Test
  fun `an image that is within them keeps its size`() {
    assertEquals(1080 to 2400, receipt.sizeOf(1080, 2400))
    assertEquals(300 to 200, ImageLimits(maxWidth = 1080).sizeOf(300, 200))
  }

  @Test
  fun `a photo of 12, 50 and 200 megapixels has 4, in its own shape`() {
    for ((width, height) in listOf(3024 to 4032, 6120 to 8160, 12_240 to 16_320)) {
      assertEquals(1732 to 2309, receipt.sizeOf(width, height))
    }
  }

  @Test
  fun `the longer side counts, whichever it is`() {
    assertEquals(369 to 4096, receipt.sizeOf(1080, 12_000))
    assertEquals(4096 to 369, receipt.sizeOf(12_000, 1080))
    assertEquals(600 to 6667, ImageLimits(maxPixels = 4_000_000, maxSide = 8192).sizeOf(1080, 12_000))
  }

  @Test
  fun `a width is for the width only`() {
    assertEquals(1080 to 7200, ImageLimits(maxWidth = 1080).sizeOf(1440, 9600))
  }

  @Test
  fun `no image takes more than 32 MB, whatever is asked for`() {
    for (limits in listOf(ImageLimits(), ImageLimits(maxPixels = Int.MAX_VALUE))) {
      val (width, height) = limits.sizeOf(12_240, 16_320)
      assertTrue("$width x $height", width.toLong() * height <= 8_010_000)
    }
  }

  @Test
  fun `a line that is one pixel high stays one`() {
    assertEquals(4096 to 1, receipt.sizeOf(60_000, 2))
  }

  @Test
  fun `a limit of nothing is refused`() {
    assertThrows(IllegalArgumentException::class.java) { ImageLimits(maxWidth = 0) }
    assertThrows(IllegalArgumentException::class.java) { ImageLimits(maxSide = -1) }
  }
}
