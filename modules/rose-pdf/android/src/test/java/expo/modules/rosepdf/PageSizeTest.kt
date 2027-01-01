package expo.modules.rosepdf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/** `./gradlew :rose-pdf:testDebugUnitTest` in android/, after a prebuild. Not part of `pnpm test`. */
class PageSizeTest {
  private val a4 = Size(595, 842)

  @Test
  fun `a page is as wide as it was asked for`() {
    assertEquals(Size(240, 339), pictureSize(a4, 240))
    assertEquals(Size(1080, 1528), pictureSize(a4, 1080))
    assertEquals(Size(2160, 3056), pictureSize(a4, 2160))
  }

  @Test
  fun `no page is wider than the ceiling`() {
    assertEquals(pictureSize(a4, MAX_WIDTH), pictureSize(a4, MAX_WIDTH + 1))
    assertEquals(pictureSize(a4, MAX_WIDTH), pictureSize(a4, Int.MAX_VALUE))
  }

  @Test
  fun `a page that is wider than it is high keeps its proportions`() {
    assertEquals(Size(2160, 1526), pictureSize(Size(842, 595), 2160))
  }

  @Test
  fun `a very long page is drawn smaller`() {
    // 80 mm wide and over two metres long: 2160 wide, it would take 495 MB.
    assertEquals(Size(548, 14_573), pictureSize(Size(226, 6000), 2160))
    // Narrower than the ceiling, it is what was asked for.
    assertEquals(Size(240, 6371), pictureSize(Size(226, 6000), 240))
    // Here the side is the limit, not the pixels.
    assertEquals(Size(113, MAX_SIDE), pictureSize(Size(100, 14_400), 2160))
  }

  @Test
  fun `no size of a page or of a picture goes over a limit, or down to nothing`() {
    val sides = listOf(0, 1, 2, 3, 71, 226, 595, 612, 842, 1191, 5000, 14_400, 200_000, Int.MAX_VALUE)
    for (width in sides) for (height in sides) for (wanted in listOf(1, 2, 240, 1079, 1080, 2160, 5000, Int.MAX_VALUE)) {
      val size = pictureSize(Size(width, height), wanted)
      val what = "$width x $height at $wanted: $size"
      assertTrue(what, size.width in 1..minOf(wanted, MAX_WIDTH))
      assertTrue(what, size.height in 1..MAX_SIDE)
      assertTrue(what, size.width.toLong() * size.height <= MAX_PIXELS)
    }
  }

  @Test
  fun `the proportions are the page's, to a pixel`() {
    for (width in 200..1200 step 7) for (height in 200..3000 step 31) for (wanted in listOf(1080, 2160)) {
      val size = pictureSize(Size(width, height), wanted)
      val exact = size.width.toDouble() * height / width
      assertTrue("$width x $height at $wanted: $size", abs(size.height - exact) <= 1 + height.toDouble() / width)
    }
  }

  @Test
  fun `a width of nothing is refused`() {
    for (width in listOf(0, -1)) assertThrows(IllegalArgumentException::class.java) { pictureSize(a4, width) }
  }
}
