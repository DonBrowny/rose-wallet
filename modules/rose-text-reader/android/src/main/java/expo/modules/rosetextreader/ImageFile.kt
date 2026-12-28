package expo.modules.rosetextreader

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorSpace
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.PixelFormat
import android.graphics.PorterDuff
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import androidx.annotation.RequiresApi
import java.io.EOFException
import java.io.File
import java.io.FileNotFoundException
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * The most pixels an image is opened with, 4 bytes each: a receipt 1080 wide keeps its own size up to 7,400 high, and
 * a photo of 50 megapixels, which would take 200 MB, is opened smaller.
 */
private const val MAX_PIXELS = 8_000_000

/** An opened image. It may be smaller than the file's own image, whose size is `width` by `height`. */
internal class OpenImage(val bitmap: Bitmap, val width: Int, val height: Int)

/** The file is no image that Android can read. Every other failure is one of reading. */
internal class NotAnImageException(cause: Throwable? = null) : Exception("The file is not an image", cause)

/** A path, or the file:// address that expo-file-system gives. */
internal fun fileOf(path: String): File = File(if (path.startsWith("file:")) Uri.parse(path).path ?: "" else path)

/**
 * Opens an image upright, as Android shows it (a photo can be stored on its side), on white where it is see-through.
 * It is no wider than `maxWidth`, and never larger than its own size.
 */
internal fun openImage(file: File, maxWidth: Int = Int.MAX_VALUE): OpenImage {
  if (!file.isFile) throw FileNotFoundException("There is no such file")
  return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) decode(file, maxWidth) else decodeBeforeAndroid9(file, maxWidth)
}

private fun scaleFor(width: Int, height: Int, maxWidth: Int): Double =
  minOf(1.0, maxWidth.toDouble() / width, sqrt(MAX_PIXELS / (width.toDouble() * height)))

private fun scaled(size: Int, scale: Double): Int = max(1, (size * scale).roundToInt())

@RequiresApi(Build.VERSION_CODES.P)
private fun decode(file: File, maxWidth: Int): OpenImage {
  var width = 0
  var height = 0
  val bitmap = try {
    // It throws for a file that ends too early, where part of the image would pass for all of it.
    ImageDecoder.decodeBitmap(ImageDecoder.createSource(file)) { decoder, info, _ ->
      width = info.size.width
      height = info.size.height
      val scale = scaleFor(width, height, maxWidth)
      if (scale < 1) decoder.setTargetSize(scaled(width, scale), scaled(height, scale))
      // ML Kit cannot read the pixels of a bitmap that is on the GPU.
      decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
      decoder.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB))
      decoder.setPostProcessor { canvas ->
        canvas.drawColor(Color.WHITE, PorterDuff.Mode.DST_OVER)
        PixelFormat.OPAQUE
      }
    }
  } catch (e: ImageDecoder.DecodeException) {
    // The size comes first: without one, it is no image.
    throw if (width == 0) NotAnImageException(e) else e
  }
  return OpenImage(inPlainPixels(bitmap), width, height)
}

/** An image with 16 bits for each colour is opened with them. ML Kit and JPEG take 8. */
private fun inPlainPixels(bitmap: Bitmap): Bitmap {
  if (bitmap.config == Bitmap.Config.ARGB_8888) return bitmap
  val plain = bitmap.copy(Bitmap.Config.ARGB_8888, false) ?: throw IllegalStateException("The image was not converted")
  bitmap.recycle()
  return plain
}

/** ImageDecoder came with Android 9. The older way turns no photo upright, and opens a file that ends too early. */
private fun decodeBeforeAndroid9(file: File, maxWidth: Int): OpenImage {
  val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeFile(file.path, size)
  if (size.outWidth <= 0 || size.outHeight <= 0) throw NotAnImageException()
  if (!hasItsEnd(file)) throw EOFException("The file ends too early")

  val turned = when (ExifInterface(file.path).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
    ExifInterface.ORIENTATION_ROTATE_90 -> 90
    ExifInterface.ORIENTATION_ROTATE_180 -> 180
    ExifInterface.ORIENTATION_ROTATE_270 -> 270
    else -> 0
  }
  val isOnItsSide = turned % 180 != 0
  val width = if (isOnItsSide) size.outHeight else size.outWidth
  val height = if (isOnItsSide) size.outWidth else size.outHeight
  val scale = scaleFor(width, height, maxWidth)

  // A large one is opened at a half, a quarter… first, then brought to the exact size. Both are in memory for a moment.
  val options = BitmapFactory.Options().apply {
    inMutable = true
    inSampleSize = sampleSizeFor(width, height, scale)
  }
  val opened = BitmapFactory.decodeFile(file.path, options) ?: throw IllegalStateException("The image was not opened")
  Canvas(opened).drawColor(Color.WHITE, PorterDuff.Mode.DST_OVER)
  if (turned == 0 && scale == 1.0) return OpenImage(opened, width, height)

  val rest = min(1f, scaled(width, scale).toFloat() / (if (isOnItsSide) opened.height else opened.width))
  val matrix = Matrix().apply {
    postScale(rest, rest)
    postRotate(turned.toFloat())
  }
  val upright = Bitmap.createBitmap(opened, 0, 0, opened.width, opened.height, matrix, true)
  if (upright !== opened) opened.recycle()
  return OpenImage(upright, width, height)
}
