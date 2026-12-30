package expo.modules.rosepdf

import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

// How large a page is drawn. No Android class here, so the unit tests need no device.

/** Twice the width of most phones: a page stays sharp when it is shown twice as large. */
internal const val MAX_WIDTH = 2160

/** Each pixel takes 4 bytes, so a picture never takes more than 32 MB. */
internal const val MAX_PIXELS = 8_000_000

/** Larger than this on a side, many phones can't show a picture, and past 65,500 there is no JPEG. */
internal const val MAX_SIDE = 16_384

/** Of a page in points (1/72 inch), or of its picture in pixels. */
internal data class Size(val width: Int, val height: Int)

/**
 * The size of the picture of a page that is wanted this wide, in the page's own proportions. It is narrower than that
 * when it would be too large, as for a very long page.
 */
internal fun pictureSize(page: Size, wantedWidth: Int): Size {
  require(wantedWidth > 0) { "The width must be above 0" }
  val width = max(1, page.width).toDouble()
  val height = max(1, page.height).toDouble()
  val scale = minOf(min(wantedWidth, MAX_WIDTH) / width, sqrt(MAX_PIXELS / (width * height)), MAX_SIDE / height)
  // Rounded down, so that it stays under each limit. The small part more is for 595 * (1080 / 595.0), which can be
  // just under 1080.
  return Size(roundedDown(width * scale), roundedDown(height * scale))
}

private fun roundedDown(size: Double): Int = max(1, (size + 1e-6).toInt())
