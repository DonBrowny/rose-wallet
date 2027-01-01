package expo.modules.rosepdf

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException

private const val JPEG_QUALITY = 90

/** A PDF as Android reads it. PdfRenderer reads from the open file, whose bytes stay on the phone's storage. */
internal class AndroidPdf private constructor(private val renderer: PdfRenderer) : PdfPages {
  override val count: Int
    get() = renderer.pageCount

  override fun sizeOf(page: Int): Size =
    try {
      renderer.openPage(page).use { Size(it.width, it.height) }
    } catch (e: IllegalStateException) {
      throw DamagedPdfException("A page can't be read", e)
    }

  override fun draw(page: Int, size: Size): ByteArray {
    val picture = Bitmap.createBitmap(size.width, size.height, Bitmap.Config.ARGB_8888)
    try {
      // A page has no ground of its own, and a JPEG makes what is see-through black.
      picture.eraseColor(Color.WHITE)
      renderer.openPage(page).use { it.render(picture, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY) }
      val jpeg = ByteArrayOutputStream()
      check(picture.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, jpeg)) { "The picture was not written" }
      return jpeg.toByteArray()
    } finally {
      picture.recycle()
    }
  }

  override fun close() = renderer.close()

  companion object {
    fun read(file: File): PdfPages {
      val opened = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
      try {
        // From here on the renderer closes the file.
        return AndroidPdf(PdfRenderer(opened))
      } catch (e: Throwable) {
        opened.close()
        throw when (e) {
          is SecurityException -> NeedsPasswordException(e)
          is IOException -> DamagedPdfException("The file is no PDF, or a damaged one", e)
          else -> e
        }
      }
    }
  }
}
