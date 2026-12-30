package expo.modules.rosepdf

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class PdfEndTest {
  @get:Rule
  val folder = TemporaryFolder()

  // Gradle runs a module's tests in the module's own folder.
  private val receipts = File("../../../.maestro/files/receipts")
  private val whole = File(receipts, "rose-test-one-page.pdf").readBytes()

  private fun hasItsEnd(bytes: ByteArray) = hasItsEnd(folder.newFile().apply { writeBytes(bytes) })

  @Test
  fun `a whole file has its end, also with a few bytes after it`() {
    assertTrue(hasItsEnd(whole))
    assertTrue(hasItsEnd(whole + "\r\n\r\n".toByteArray()))
    assertTrue(hasItsEnd(whole + ByteArray(900)))
  }

  @Test
  fun `a file that was cut short has none, wherever it was cut`() {
    for (length in 0 until whole.size - "%%EOF\n".length) {
      assertFalse("$length of ${whole.size} bytes", hasItsEnd(whole.copyOf(length)))
    }
  }

  @Test
  fun `the mark near the start of a file made for the web is not its end`() {
    val start = "%PDF-1.5\n1 0 obj << /Linearized 1 >> endobj\ntrailer << /Size 9 >>\nstartxref\n0\n%%EOF\n"
    assertFalse(hasItsEnd(start.toByteArray()))
    assertFalse(hasItsEnd((start + "2 0 obj << /Type /Page >> endobj").toByteArray()))
    assertTrue(hasItsEnd((start + "2 0 obj << /Type /Page >> endobj\nstartxref\n116\n%%EOF").toByteArray()))
  }

  @Test
  fun `a file that is no PDF has none`() {
    assertFalse(hasItsEnd("Not a receipt".toByteArray()))
    assertFalse(hasItsEnd(File(receipts, "rose-test-cut-short.pdf")))
  }
}
