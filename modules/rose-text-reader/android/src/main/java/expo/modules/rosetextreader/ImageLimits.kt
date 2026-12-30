package expo.modules.rosetextreader

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

// How large an image is opened. No Android class here, so the unit tests need no device.

/**
 * The most pixels an image is opened with, 4 bytes each: a receipt 1080 wide keeps its own size up to 7,400 high, and
 * a photo of 50 megapixels, which would take 200 MB, is opened smaller.
 */
private const val MAX_PIXELS = 8_000_000

/** `maxSide` is for the longer side, whichever it is. MAX_PIXELS holds whatever they are. */
internal class ImageLimits(
  private val maxWidth: Int = Int.MAX_VALUE,
  private val maxPixels: Int = MAX_PIXELS,
  private val maxSide: Int = Int.MAX_VALUE
) {
  init {
    require(minOf(maxWidth, maxPixels, maxSide) > 0) { "A limit must be above 0" }
  }

  /** What an image of this size, upright, is made smaller by. It is never made larger. */
  fun scaleFor(width: Int, height: Int): Double =
    minOf(
      1.0,
      minOf(maxWidth.toDouble() / width, maxSide.toDouble() / max(width, height)),
      sqrt(minOf(maxPixels, MAX_PIXELS) / (width.toDouble() * height))
    )
}

internal fun scaled(size: Int, scale: Double): Int = max(1, (size * scale).roundToInt())

/**
 * What an image that was opened at a half, a quarter… is still made smaller by, each side to its own size: with one factor
 * for both, what is rounded on the short side is many pixels on a long one. `width` and `height` are of the whole image,
 * upright; one that is stored on its side is opened on its side. No side is made larger.
 */
internal fun restOf(
  openedWidth: Int,
  openedHeight: Int,
  width: Int,
  height: Int,
  scale: Double,
  isOnItsSide: Boolean
): Pair<Float, Float> {
  val across = scaled(if (isOnItsSide) height else width, scale)
  val down = scaled(if (isOnItsSide) width else height, scale)
  return min(1f, across.toFloat() / openedWidth) to min(1f, down.toFloat() / openedHeight)
}
