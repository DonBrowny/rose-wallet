package expo.modules.rosecamera

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class LeftoversTest {
  @get:Rule
  val phone = TemporaryFolder()

  private val now = 1_800_000_000_000
  private val folder by lazy { phone.newFolder("receipt-copies") }

  private fun file(name: String, at: Long = now) = File(folder, name).apply {
    writeText("plain")
    setLastModified(at)
  }

  private fun left() = folder.list().orEmpty().sorted()

  @Test
  fun `every plain copy goes, whatever it is`() {
    file("photo")
    file("invoice.pdf")
    File(folder, "sub").apply { mkdirs() }.resolve("inside").writeText("plain")

    deleteLeftovers(folder, null, now)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `the photo that waits stays, and only that one`() {
    file("photo")
    val awaited = file("awaited")

    deleteLeftovers(folder, awaited, now)
    // Android can end Rose more than once before it is opened again.
    deleteLeftovers(folder, awaited, now)
    assertEquals(listOf("awaited"), left())
  }

  @Test
  fun `a photo that nobody took for a week goes, also when the clock was put back`() {
    deleteLeftovers(folder, file("awaited", now - PHOTO_WAITS_MS + 1000), now)
    assertEquals(listOf("awaited"), left())

    deleteLeftovers(folder, file("awaited", now - PHOTO_WAITS_MS), now)
    assertEquals(emptyList<String>(), left())
    deleteLeftovers(folder, file("awaited", now + PHOTO_WAITS_MS), now)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a photo is there once the camera has written it`() {
    val photo = File(folder, "awaited")
    assertFalse(isWritten(photo))
    photo.createNewFile()
    assertFalse(isWritten(photo))
    photo.writeText("plain")
    assertTrue(isWritten(photo))
  }

  @Test
  fun `the camera may not have written it yet, and there may be no folder`() {
    deleteLeftovers(folder, File(folder, "awaited"), now)
    assertEquals(emptyList<String>(), left())

    val none = File(phone.root, "none")
    deleteLeftovers(none, null, now)
    assertFalse(none.exists())
  }
}
