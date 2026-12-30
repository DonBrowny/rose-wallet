package expo.modules.rosepdf

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class OpenPdfsTest {
  @get:Rule
  val folder = TemporaryFolder()

  private lateinit var copies: File
  private val wholeFile = "%PDF-1.4\nstartxref\n9\n%%EOF\n"

  /** Pages that say when two of them are drawn at once, and when one is drawn after the end. */
  private inner class FakePages(
    override val count: Int = 3,
    private val whileDrawing: (page: Int) -> Unit = {},
  ) : PdfPages {
    val drawn = mutableListOf<Int>()
    var isClosed = false
    private val drawing = AtomicInteger()

    override fun sizeOf(page: Int) = Size(100 + page, 200)

    override fun draw(page: Int, size: Size): ByteArray {
      check(!isClosed) { "Drawn after it was closed" }
      check(drawing.incrementAndGet() == 1) { "Two pages at once" }
      drawn += page
      whileDrawing(page)
      drawing.decrementAndGet()
      return byteArrayOf(page.toByte())
    }

    override fun close() {
      check(drawing.get() == 0) { "Closed while a page was drawn" }
      isClosed = true
    }
  }

  @Before
  fun makeFolder() {
    copies = folder.newFolder("no_backup", "receipt-copies")
  }

  private fun copy(name: String = "invoice.pdf", content: String = wholeFile) =
    File(copies, name).apply { writeText(content) }

  private fun left() = copies.list()?.sorted() ?: emptyList<String>()

  /** Within some seconds: work that waits for itself fails, and does not hang. */
  private fun <T> run(work: suspend kotlinx.coroutines.CoroutineScope.() -> T): T =
    runBlocking { withTimeout(10_000, work) }

  private inline fun <reified T : Throwable> assertFails(crossinline work: suspend () -> Unit): T =
    assertThrows(T::class.java) { run { work() } }

  @Test
  fun `an open PDF has the size of each page, and its copy is there until it is closed`() = run {
    val pages = FakePages()
    val pdfs = OpenPdfs(copies) { pages }
    val opened = pdfs.open(copy())

    assertEquals(listOf(Size(100, 200), Size(101, 200), Size(102, 200)), opened.pages)
    assertTrue("nothing is drawn by opening it", pages.drawn.isEmpty())
    assertEquals(listOf("invoice.pdf"), left())

    pdfs.close(opened.id)
    assertTrue(pages.isClosed)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a page is drawn in its own proportions`() = run {
    val pdfs = OpenPdfs(copies) { FakePages() }
    val drawn = pdfs.draw(pdfs.open(copy()).id, 0, 50)

    assertEquals(Size(50, 100), drawn.size)
    assertEquals(listOf<Byte>(0), drawn.jpeg.toList())
  }

  @Test
  fun `one page is drawn at a time, however many are asked for at once, also of two PDFs`() = run {
    // The two share the check that finds two at once.
    val pages = FakePages(count = 20) { Thread.sleep(2) }
    val pdfs = OpenPdfs(copies) { pages }
    val ids = listOf(pdfs.open(copy("a.pdf")).id, pdfs.open(copy("b.pdf")).id)

    val drawn = ids.flatMap { id -> List(20) { page -> async(Dispatchers.IO) { pdfs.draw(id, page, 100) } } }.awaitAll()

    assertEquals(40, drawn.size)
    assertEquals(40, pages.drawn.size)
    assertEquals(List(20) { it.toByte() }, drawn.take(20).map { it.jpeg.single() })
  }

  @Test
  fun `a PDF that is closed while a page is drawn finishes that page, and draws no other`() = run {
    val isDrawing = CompletableDeferred<Unit>()
    val mayGoOn = CountDownLatch(1)
    val pages = FakePages(count = 5) {
      isDrawing.complete(Unit)
      mayGoOn.await(5, TimeUnit.SECONDS)
    }
    val pdfs = OpenPdfs(copies) { pages }
    val id = pdfs.open(copy()).id

    val first = async(Dispatchers.IO) { pdfs.draw(id, 0, 100) }
    isDrawing.await()
    val waiting = List(4) { page -> async(Dispatchers.IO) { runCatching { pdfs.draw(id, page + 1, 100) } } }
    // Long enough that all four wait for their turn. One that comes later finds it closed, which is the same error.
    Thread.sleep(100)
    val closing = async(Dispatchers.IO) { pdfs.close(id) }
    Thread.sleep(50)
    assertFalse("closed under the page that is drawn", pages.isClosed)
    mayGoOn.countDown()

    assertEquals(listOf<Byte>(0), first.await().jpeg.toList())
    assertTrue(waiting.awaitAll().all { it.exceptionOrNull() is ClosedPdfException })
    closing.await()
    assertEquals(listOf(0), pages.drawn)
    assertTrue(pages.isClosed)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a page that does not exist has an error of its own, and the PDF stays open`() = run {
    val pdfs = OpenPdfs(copies) { FakePages(count = 2) }
    val id = pdfs.open(copy()).id

    for (page in listOf(-1, 2, 99)) assertFails<NoSuchPageException> { pdfs.draw(id, page, 100) }
    assertEquals(listOf<Byte>(1), pdfs.draw(id, 1, 100).jpeg.toList())
  }

  @Test
  fun `a closed PDF draws nothing, and closing it again does nothing`() = run {
    val pdfs = OpenPdfs(copies) { FakePages() }
    val id = pdfs.open(copy()).id
    pdfs.close(id)
    pdfs.close(id)

    assertFails<ClosedPdfException> { pdfs.draw(id, 0, 100) }
    assertFails<ClosedPdfException> { pdfs.draw("never opened", 0, 100) }
    Unit
  }

  @Test
  fun `a PDF that can't be opened leaves no copy, and says why`() {
    val withPassword = OpenPdfs(copies) { throw NeedsPasswordException() }
    assertFails<NeedsPasswordException> { withPassword.open(copy()) }
    assertEquals(emptyList<String>(), left())

    val damaged = OpenPdfs(copies) { throw DamagedPdfException("from Android", IOException()) }
    assertFails<DamagedPdfException> { damaged.open(copy()) }
    assertEquals(emptyList<String>(), left())

    val withoutPages = FakePages(count = 0)
    assertFails<DamagedPdfException> { OpenPdfs(copies) { withoutPages }.open(copy()) }
    assertTrue(withoutPages.isClosed)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `one that was cut short never reaches Android`() {
    val pdfs = OpenPdfs(copies) { throw AssertionError("Android would draw what is there") }

    assertFails<DamagedPdfException> { pdfs.open(copy(content = wholeFile.dropLast(8))) }
    assertFails<DamagedPdfException> { pdfs.open(copy(content = "")) }
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a page that can't be read closes the file again`() {
    val pages = object : PdfPages by FakePages() {
      var isClosed = false

      override fun sizeOf(page: Int): Size = if (page == 2) throw DamagedPdfException("A page") else Size(1, 1)

      override fun close() {
        isClosed = true
      }
    }

    assertFails<DamagedPdfException> { OpenPdfs(copies) { pages }.open(copy()) }
    assertTrue(pages.isClosed)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a page without a size is a page that can't be read, and no other is looked at`() {
    for (size in listOf(Size(0, 0), Size(595, 0), Size(0, 842))) {
      val looked = mutableListOf<Int>()
      val fake = FakePages(count = MAX_PAGES)
      val pages = object : PdfPages by fake {
        override fun sizeOf(page: Int): Size {
          looked += page
          return if (page == 1) size else Size(595, 842)
        }
      }

      assertFails<DamagedPdfException> { OpenPdfs(copies) { pages }.open(copy()) }
      assertEquals(listOf(0, 1), looked)
      assertTrue(fake.isClosed)
      assertEquals(emptyList<String>(), left())
    }
  }

  @Test
  fun `a file that names more pages than any receipt has is refused before one is looked at`() = run {
    val many = object : PdfPages by FakePages(count = MAX_PAGES + 1) {
      override fun sizeOf(page: Int): Size = throw AssertionError("Looked at page $page")
    }
    assertFails<IllegalStateException> { OpenPdfs(copies) { many }.open(copy()) }
    assertEquals(emptyList<String>(), left())

    assertEquals(MAX_PAGES, OpenPdfs(copies) { FakePages(count = MAX_PAGES) }.open(copy()).pages.size)
  }

  @Test
  fun `a close that is cancelled while it waits closes the PDF all the same`() = run {
    val isDrawing = CompletableDeferred<Unit>()
    val mayGoOn = CountDownLatch(1)
    val pages = FakePages {
      isDrawing.complete(Unit)
      mayGoOn.await(5, TimeUnit.SECONDS)
    }
    val pdfs = OpenPdfs(copies) { pages }
    val id = pdfs.open(copy()).id
    val drawing = async(Dispatchers.IO) { pdfs.draw(id, 0, 100) }
    isDrawing.await()

    val closing = launch(Dispatchers.IO) { pdfs.close(id) }
    // Long enough that it waits for the page in hand.
    Thread.sleep(100)
    closing.cancel()
    mayGoOn.countDown()
    drawing.await()
    closing.join()

    assertTrue(pages.isClosed)
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a PDF that is opened while all are closed is closed too, and none opens after that`() = run {
    val isReading = CompletableDeferred<Unit>()
    val mayGoOn = CountDownLatch(1)
    val pages = FakePages()
    val pdfs = OpenPdfs(copies) {
      isReading.complete(Unit)
      mayGoOn.await(5, TimeUnit.SECONDS)
      pages
    }
    val opening = async(Dispatchers.IO) { pdfs.open(copy("a.pdf")) }
    isReading.await()
    val closing = async(Dispatchers.IO) { pdfs.closeAll() }
    Thread.sleep(100)
    mayGoOn.countDown()
    opening.await()
    closing.await()

    assertTrue(pages.isClosed)
    assertEquals(emptyList<String>(), left())
    assertFails<ClosedPdfException> { pdfs.open(copy("b.pdf")) }
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `one PDF that can't be closed keeps no other open`() = run {
    val opened = mutableListOf<FakePages>()
    val pdfs = OpenPdfs(copies) {
      val fake = FakePages().also { opened += it }
      object : PdfPages by fake {
        override fun close() {
          fake.close()
          throw IOException("from Android")
        }
      }
    }
    for (name in listOf("a.pdf", "b.pdf", "c.pdf")) pdfs.open(copy(name))

    pdfs.closeAll()

    assertEquals(listOf(true, true, true), opened.map { it.isClosed })
    assertEquals(emptyList<String>(), left())
  }

  @Test
  fun `a file outside the folder of copies is refused, and stays`() {
    val pdfs = OpenPdfs(copies) { FakePages() }
    val kept = folder.newFile("kept.pdf").apply { writeText(wholeFile) }
    val inside = File(copies, "sub").apply { mkdirs() }

    assertFails<IllegalArgumentException> { pdfs.open(kept) }
    assertFails<IllegalArgumentException> { pdfs.open(File(copies, "../../kept.pdf")) }
    assertFails<IllegalArgumentException> { pdfs.open(File(inside, "deep.pdf")) }
    assertFails<FileNotFoundException> { pdfs.open(File(copies, "none.pdf")) }
    assertTrue(kept.exists())
  }

  @Test
  fun `closing all leaves no copy, and a start of the app leaves none that nobody closed`() = run {
    val pdfs = OpenPdfs(copies) { FakePages() }
    pdfs.open(copy("a.pdf"))
    pdfs.open(copy("b.pdf"))
    pdfs.closeAll()
    assertEquals(emptyList<String>(), left())

    copy("left.pdf")
    File(copies, "folder").mkdirs()
    pdfs.deleteCopies()
    assertEquals(emptyList<String>(), left())
    // And with no folder at all, as on a new phone.
    pdfs.deleteCopies()
  }
}
