package expo.modules.rosecamera

/**
 * What the camera app was asked for and has not answered: one photo at a time. Used on the main thread only. No Android
 * class here, so the unit tests need no device.
 */
internal class PhotoRequests<R : Any> {
  var open: R? = null
    private set

  /** Rose is in front again, and the camera has not answered. */
  private var isUnanswered = false

  /**
   * Whether another call is the second tap of a double tap. That one can come after Rose has gone behind the camera: it
   * goes through JavaScript first. So the return counts, and not the leaving: Android gives the answer before it brings
   * Rose back, and a request that is open then gets none, as when Rose was swiped away behind the camera.
   */
  val isCameraOpen: Boolean
    get() = open != null && !isUnanswered

  fun start(request: R) {
    open = request
    isUnanswered = false
  }

  fun onRoseInFront() {
    isUnanswered = open != null
  }

  /** The camera answered, or never will. */
  fun close(): R? = open.also { open = null }
}
