package expo.modules.rosecamera

import android.content.ContentResolver
import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import expo.modules.roseshare.isReadByRight
import kotlinx.coroutines.CoroutineDispatcher
import java.io.File
import java.io.IOException

internal class CheckedFile(val file: File, val kind: FileKind, val size: Long)

/**
 * Checks a file that comes in as a receipt. A chosen one is copied first: its app may change it, or take it away, between
 * two reads. A photo is in the folder of copies already. Throws a RefusedException, and then no copy is left, and no photo.
 */
internal suspend fun bringIn(
  context: Context,
  copies: ReceiptCopies,
  source: Uri,
  maxBytes: Long,
  oneAtATime: CoroutineDispatcher
): CheckedFile {
  val photo = copies.find(source)
  val file = photo ?: copies.newFile()
  val copy = {
    val size = if (photo == null) copyInto(file, context, source, maxBytes) else photo.length()
    if (size > maxBytes) throw RefusedException(Refusal.TOO_LARGE)
    size
  }
  val (kind, size) = takeIn(file, oneAtATime, copy) { checkedKind(file) }
  return CheckedFile(file, kind, size)
}

private fun copyInto(file: File, context: Context, source: Uri, maxBytes: Long): Long {
  // Rose reads a file:// address with its own rights, and the address of some providers too.
  if (source.scheme != ContentResolver.SCHEME_CONTENT || isReadByRight(context, source)) {
    throw RefusedException(Refusal.FORBIDDEN_ADDRESS)
  }
  val input = context.contentResolver.openInputStream(source) ?: throw RefusedException(Refusal.UNREADABLE)
  return input.use {
    val output = try {
      file.outputStream()
    } catch (e: IOException) {
      throw RefusedException(Refusal.NO_SPACE, e)
    }
    output.use { copyUpTo(maxBytes, input, output) }
  }
}

private fun checkedKind(file: File): FileKind {
  val head = file.inputStream().use(::headOf)
  if (head.isEmpty()) throw RefusedException(Refusal.UNREADABLE)
  val kind = kindOf(head)
  if (kind == FileKind.PDF || canOpenImage(file)) return kind ?: FileKind.PHOTO
  throw RefusedException(if (kind == null) Refusal.NOT_IMAGE_OR_PDF else Refusal.UNREADABLE)
}

/**
 * Whether Android opens it as an image, all of it: from Android 9 on, one that was cut short does not pass. Before that
 * its missing part would be grey, and shrinkImage() of rose-text-reader is what notices.
 */
private fun canOpenImage(file: File): Boolean =
  try {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      ImageDecoder.decodeBitmap(ImageDecoder.createSource(file)) { decoder, info, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        decoder.setTargetSampleSize(trialSampleSize(info.size.width, info.size.height))
      }.recycle()
      true
    } else {
      val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(file.path, size)
      size.outWidth > 0 && size.outHeight > 0
    }
  } catch (e: Exception) {
    false
  } catch (e: OutOfMemoryError) {
    false
  }
