package expo.modules.rosetextreader

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Rect
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID
import kotlin.math.ceil
import kotlin.math.floor

/** ML Kit takes no image that is smaller than this on a side. There is no text to read in one. */
private const val MIN_SIDE = 32

private const val JPEG_QUALITY = 85

/** In the app's cache. Whoever asks for a copy moves it or deletes it. */
private const val COPIES_FOLDER = "image-copies"

/** Reads the text of an image on the phone, with ML Kit's model for Latin script, which is inside the app. */
class RoseTextReaderModule : Module() {
  private val recognizer = lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

  // Off the main thread, and off the queue that the other modules share. One image at a time: each takes up to 32 MB.
  private val oneAtATime = Dispatchers.IO.limitedParallelism(1)

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("RoseTextReader")

    // The image's size, and each line that was read with its words. Boxes are in pixels of the image, upright. The
    // lines come in ML Kit's order: src/services/image-reader puts them from top to bottom.
    AsyncFunction("readText") Coroutine { path: String ->
      withContext(oneAtATime) { orReject { readText(fileOf(path)) } }
    }

    // A JPEG copy, no wider than maxWidth, in the app's cache.
    AsyncFunction("shrinkImage") Coroutine { path: String, maxWidth: Int ->
      withContext(oneAtATime) { orReject { shrinkImage(fileOf(path), maxWidth) } }
    }

    OnDestroy {
      if (recognizer.isInitialized()) recognizer.value.close()
    }
  }

  private fun readText(file: File): Map<String, Any> {
    val image = openImage(file)
    try {
      val lines = if (minOf(image.bitmap.width, image.bitmap.height) < MIN_SIDE) emptyList() else linesOf(image.bitmap)
      val toImage = Scale(image)
      return mapOf(
        "width" to image.width,
        "height" to image.height,
        "lines" to lines.map { line ->
          val lineBox = line.boundingBox ?: throw IllegalStateException("A line has no box")
          mapOf(
            "text" to line.text,
            "box" to toImage.box(lineBox),
            "words" to line.elements.map { word ->
              mapOf("text" to word.text, "box" to toImage.box(word.boundingBox ?: lineBox))
            }
          )
        }
      )
    } finally {
      image.bitmap.recycle()
    }
  }

  private fun linesOf(bitmap: Bitmap): List<Text.Line> =
    Tasks.await(recognizer.value.process(InputImage.fromBitmap(bitmap, 0))).textBlocks.flatMap { it.lines }

  private fun shrinkImage(file: File, maxWidth: Int): Map<String, Any> {
    require(maxWidth > 0) { "maxWidth must be above 0" }
    val image = openImage(file, maxWidth)
    val folder = File(context.cacheDir, COPIES_FOLDER).apply { mkdirs() }
    val copy = File(folder, "${UUID.randomUUID()}.jpg")
    try {
      val isWritten = copy.outputStream().use { image.bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, it) }
      check(isWritten) { "The copy was not written" }
      return mapOf("path" to copy.path, "width" to image.bitmap.width, "height" to image.bitmap.height)
    } catch (e: Throwable) {
      copy.delete()
      throw e
    } finally {
      image.bitmap.recycle()
    }
  }
}

/** From pixels of the opened image to pixels of the file's image. Rounded outwards, and never outside the image. */
private class Scale(private val image: OpenImage) {
  private val x = image.width.toDouble() / image.bitmap.width
  private val y = image.height.toDouble() / image.bitmap.height

  fun box(box: Rect): Map<String, Int> {
    val left = floor(box.left * x).toInt().coerceIn(0, image.width)
    val top = floor(box.top * y).toInt().coerceIn(0, image.height)
    val right = ceil(box.right * x).toInt().coerceIn(left, image.width)
    val bottom = ceil(box.bottom * y).toInt().coerceIn(top, image.height)
    return mapOf("x" to left, "y" to top, "width" to right - left, "height" to bottom - top)
  }
}

/** Everything or a named error, also when the memory is not there. The message never has text of the image. */
private inline fun <T> orReject(work: () -> T): T =
  try {
    work()
  } catch (e: CancellationException) {
    throw e
  } catch (e: NotAnImageException) {
    throw CodedException("NOT_AN_IMAGE", e.message, e)
  } catch (e: Throwable) {
    throw CodedException("READ_FAILED", "The image was not read: ${e.message}", e)
  }
