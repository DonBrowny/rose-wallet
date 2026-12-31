package expo.modules.rosecamera

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicInteger

class TakeInTest {
  @get:Rule
  val phone = TemporaryFolder()

  private val oneAtATime = Dispatchers.IO.limitedParallelism(1)

  private fun file(name: String) = File(phone.root, name).apply { writeText("plain") }

  @Test
  fun `a file that never arrives does not hold up the next one`() = runBlocking {
    val end = CountDownLatch(1)
    val hanging = async(Dispatchers.IO) { takeIn(file("a"), oneAtATime, { end.await(); 1L }, { FileKind.PDF }) }
    try {
      val next = withTimeout(5000) { takeIn(file("b"), oneAtATime, { 2L }, { FileKind.PHOTO }) }
      assertEquals(FileKind.PHOTO to 2L, next)
      assertFalse(hanging.isCompleted)
    } finally {
      end.countDown()
    }
    assertEquals(FileKind.PDF to 1L, hanging.await())
  }

  @Test
  fun `one image is opened at a time`() = runBlocking {
    val open = AtomicInteger()
    val most = AtomicInteger()
    val all = (1..8).map {
      async(Dispatchers.IO) {
        takeIn(file("$it"), oneAtATime, { 1L }, {
          most.accumulateAndGet(open.incrementAndGet(), ::maxOf)
          Thread.sleep(10)
          open.decrementAndGet()
        })
      }
    }
    all.forEach { it.await() }
    assertEquals(1, most.get())
  }

  @Test
  fun `whatever fails, the copy goes, and the refusal has a name`() = runBlocking {
    val refusals = listOf<Pair<() -> Long, () -> FileKind>>(
      { throw RefusedException(Refusal.TOO_LARGE) } to { FileKind.PDF },
      { throw SecurityException("not yours") } to { FileKind.PDF },
      { 1L } to { throw RefusedException(Refusal.NOT_IMAGE_OR_PDF) },
      { 1L } to { throw OutOfMemoryError() }
    ).map { (copy, look) ->
      val copied = file("copy")
      try {
        takeIn(copied, oneAtATime, copy, look)
        fail("It was taken in")
        null
      } catch (e: RefusedException) {
        assertFalse(copied.exists())
        e.refusal
      }
    }
    assertEquals(
      listOf(Refusal.TOO_LARGE, Refusal.UNREADABLE, Refusal.NOT_IMAGE_OR_PDF, Refusal.UNREADABLE),
      refusals
    )
  }

  @Test
  fun `the end of the app is no refusal, and leaves no copy either`() = runBlocking {
    val copied = file("copy")
    try {
      takeIn(copied, oneAtATime, { throw CancellationException() }, { FileKind.PDF })
      fail("It was taken in")
    } catch (e: CancellationException) {
      assertFalse(copied.exists())
    }
  }
}
