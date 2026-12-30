package expo.modules.rosecamera

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PhotoRequestsTest {
  private val requests = PhotoRequests<String>()

  @Test
  fun `the first call opens the camera`() {
    assertFalse(requests.isCameraOpen)
    // Rose comes to the front all the time without a request.
    requests.onRoseInFront()
    requests.start("first")
    assertTrue(requests.isCameraOpen)
  }

  @Test
  fun `a second call before Rose goes behind the camera, and after it, is the second tap`() {
    requests.start("first")
    assertTrue(requests.isCameraOpen)
    // Going behind it says nothing here, and the camera can stay open for long: the first request stays.
    assertTrue(requests.isCameraOpen)
    assertEquals("first", requests.open)
  }

  @Test
  fun `a call after Rose came back without an answer opens the camera again`() {
    requests.start("first")
    requests.onRoseInFront()
    assertFalse(requests.isCameraOpen)
    assertEquals("first", requests.close())

    requests.start("second")
    assertTrue(requests.isCameraOpen)
    assertEquals("second", requests.open)
  }

  @Test
  fun `the answer comes before Rose is in front, and the next call opens the camera`() {
    requests.start("first")
    assertEquals("first", requests.close())
    requests.onRoseInFront()
    assertFalse(requests.isCameraOpen)
    assertNull(requests.open)
    // An answer that nobody waits for: Rose was ended in between.
    assertNull(requests.close())

    requests.start("second")
    assertTrue(requests.isCameraOpen)
  }
}
