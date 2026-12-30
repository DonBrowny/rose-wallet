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
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

/** ML Kit takes no image that is smaller than this on a side. There is no text to read in one. */
private const val MIN_SIDE = 32

private const val JPEG_QUALITY = 85

/**
 * In the app's storage that is never backed up. Not in its cache: when the phone is short of space, Android empties that
 * at any moment. Whoever asks for a copy moves it or deletes it, and each start of the app empties the folder.
 */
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

    // The image's size, and each line that was read with its words, and their characters. Boxes are in pixels of the
    // image, upright. The lines come in ML Kit's order: src/services/image-reader puts them from top to bottom.
    AsyncFunction("readText") Coroutine { path: String ->
      withContext(oneAtATime) { orReject { readText(fileOf(path)) } }
    }

    // A JPEG copy within the limits that are given: how wide, how many pixels, and how long its longer side.
    AsyncFunction("shrinkImage") Coroutine { path: String, maxWidth: Int?, maxPixels: Int?, maxSide: Int? ->
      val most = Int.MAX_VALUE
      withContext(oneAtATime) {
        orReject { shrinkImage(fileOf(path), ImageLimits(maxWidth ?: most, maxPixels ?: most, maxSide ?: most)) }
      }
    }

    // A copy that nobody took, because the app was ended first, would stay for good: a receipt that can be read. On the
    // same lane as the reads, so it is done before the first new copy is made. When there is no context any more the app
    // is ending, and the next start does it.
    OnCreate {
      CoroutineScope(oneAtATime).launch { runCatching { copiesFolder().deleteRecursively() } }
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
          part(line.text, toImage.box(lineBox), line.confidence) + mapOf(
            "words" to line.elements.map { word ->
              val wordBox = word.boundingBox ?: throw IllegalStateException("A word has no box")
              part(word.text, toImage.box(wordBox), word.confidence) +
                mapOf("characters" to charactersOf(word, toImage))
            }
          )
        }
      )
    } finally {
      image.bitmap.recycle()
    }
  }

  /** None when one of them has no box: a place that is made up would say something wrong about the others. */
  private fun charactersOf(word: Text.Element, toImage: Scale): List<Map<String, Any>> {
    val characters = word.symbols.mapNotNull { character ->
      character.boundingBox?.let { part(character.text, toImage.box(it), character.confidence) }
    }
    return if (characters.size == word.symbols.size) characters else emptyList()
  }

  private fun linesOf(bitmap: Bitmap): List<Text.Line> =
    Tasks.await(recognizer.value.process(InputImage.fromBitmap(bitmap, 0))).textBlocks.flatMap { it.lines }

  private fun copiesFolder() = File(context.noBackupFilesDir, COPIES_FOLDER)

  private fun shrinkImage(file: File, limits: ImageLimits): Map<String, Any> {
    val image = openImage(file, limits)
    val copy = File(copiesFolder().apply { mkdirs() }, "${UUID.randomUUID()}.jpg")
    try {
      val isWritten = try {
        // It hides why a write failed, and says no.
        copy.outputStream().use { image.bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, it) }
      } catch (e: IOException) {
        throw CopyNotWrittenException(e)
      }
      if (!isWritten) throw CopyNotWrittenException()
      return mapOf("path" to copy.path, "width" to image.bitmap.width, "height" to image.bitmap.height)
    } catch (e: Throwable) {
      copy.delete()
      throw e
    } finally {
      image.bitmap.recycle()
    }
  }
}

/** The image was read, and the app's own file could not be written: a phone with no room. */
private class CopyNotWrittenException(cause: Throwable? = null) : Exception("The copy was not written", cause)

/** A text, where it is and how sure ML Kit is of it: 0 is how ML Kit says that it does not know. */
private fun part(text: String, box: Map<String, Int>, confidence: Float): Map<String, Any> {
  val part = mapOf("text" to text, "box" to box)
  return if (confidence > 0) part + ("confidence" to inThousandths(confidence)) else part
}

/** More digits than that say nothing. A small one stays above 0. */
private fun inThousandths(confidence: Float): Double = (confidence * 1000).roundToInt().coerceAtLeast(1) / 1000.0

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
  } catch (e: CopyNotWrittenException) {
    throw CodedException("NO_SPACE", e.message, e)
  } catch (e: Throwable) {
    throw CodedException("READ_FAILED", "The image was not read: ${e.message}", e)
  }
