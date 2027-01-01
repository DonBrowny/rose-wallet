package expo.modules.roseshare

import android.content.Intent
import android.content.res.Configuration
import android.graphics.drawable.ColorDrawable
import android.os.Bundle
import android.os.SystemClock
import android.view.MotionEvent
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import java.lang.ref.WeakReference

/** Registered in index.ts. */
private const val COMPONENT = "RoseShare"

/** The second tap of a double tap on Rose in the share drawer: it was meant for the drawer. */
private const val TAP_PAUSE_MS = 400L

/**
 * Rose in Android's share drawer: a see-through window over the app that shared, with a React root of its own. It has a
 * task of its own too (app.plugin.js), so Rose's main screen stays where it is, and closing it shows the other app.
 *
 * It uses React Native's delegate and not Expo's wrapper around it: that one is for the main activity (the splash
 * screen, the dev launcher and its menu).
 */
class ShareActivity : ReactActivity() {
  private var isSheetShown = false
  private var resumedAt = 0L

  /** Read by JavaScript's thread. */
  @Volatile
  private var isInFront = false

  override fun getMainComponentName() = COMPONENT

  override fun createReactActivityDelegate(): ReactActivityDelegate = DefaultReactActivityDelegate(this, COMPONENT)

  override fun onCreate(savedInstanceState: Bundle?) {
    // The scrim is the window's own, so it is there before React has started.
    drawScrim()
    current = WeakReference(this)
    // Made again by Android (the font size changed, for one): it is still the same share.
    if (savedInstanceState == null || image == null) open(intent)
    super.onCreate(null)
  }

  /** A second share while the sheet is open. */
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    // The sheet that is up is about the share before: until the next one is, Back and a tap close the window again.
    isSheetShown = false
    open(intent)
    onShare?.invoke()
  }

  /** The phone went dark or light with the sheet open. */
  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    drawScrim()
  }

  override fun onResume() {
    super.onResume()
    resumedAt = SystemClock.uptimeMillis()
    isInFront = !isFinishing
  }

  override fun onPause() {
    isInFront = false
    super.onPause()
  }

  /** Until the sheet is up, a tap anywhere is a tap on the scrim. */
  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (isSheetShown) return super.dispatchTouchEvent(event)
    if (event.action == MotionEvent.ACTION_UP && event.eventTime - resumedAt > TAP_PAUSE_MS) finish()
    return true
  }

  /**
   * Not React Native's own Back (`BackHandler`): the listeners of both React roots hear that one, so it could move
   * Rose's main screen behind the other app.
   */
  @Deprecated("ReactActivity still goes through it")
  override fun onBackPressed() {
    val tellSheet = onBack
    if (isSheetShown && tellSheet != null) tellSheet() else finish()
  }

  /** The user went elsewhere. The window is not in Recents, so there is no way back to it. */
  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    finish()
  }

  /** Every image of the share goes: those that were not reached, and the one in the sheet once JavaScript lets go of it. */
  override fun finish() {
    isInFront = false
    images.forEach { it.leave() }
    super.finish()
  }

  /**
   * The user answered the sheet of this image (#285): the next image of the share comes in the same window, or the window
   * closes after the last. The image that was answered goes, once JavaScript lets go of it.
   */
  fun showNext() {
    val answered = image ?: return finish()
    val next = images.getOrNull(images.indexOf(answered) + 1) ?: return finish()
    answered.leave()
    image = next
    // Until the next sheet is up, Back and a tap close the window, as before the first one. A tap right after the answer
    // was meant for the sheet that is going.
    isSheetShown = false
    resumedAt = SystemClock.uptimeMillis()
    onShare?.invoke()
  }

  fun sheetShown() {
    isSheetShown = true
    reportFullyDrawn()
  }

  private fun drawScrim() = window.setBackgroundDrawable(ColorDrawable(scrimColor(this)))

  /** A new share takes the place of all of the last one: also of its images that were not reached. */
  private fun open(intent: Intent) {
    images.forEach { it.leave() }
    val choice = sharedImages(applicationContext, intent)
    val count = choice.taken.size
    images = choice.taken.mapIndexed { index, uri ->
      SharedImage(applicationContext, uri, position = index + 1, count = count, shared = choice.shared)
    }
    image = images.first()
  }

  internal companion object {
    private var current = WeakReference<ShareActivity>(null)

    /** The image the sheet is about: of the last share, the one the user has come to. */
    @Volatile
    var image: SharedImage? = null
      private set

    /** Every image of the last share, in the order the other app gave them. */
    private var images: List<SharedImage> = emptyList()

    /** Told when a second share takes the place of the first. */
    var onShare: (() -> Unit)? = null

    /** Told of Android's Back once the sheet is up. */
    var onBack: (() -> Unit)? = null

    /** Whether the user sees the sheet of this share: its window is open, nothing covers it, and it shows no other share. */
    fun isInFront(id: String): Boolean = current.get()?.isInFront == true && image?.id == id

    /** The open sheet, when it is still about this share. */
    fun forShare(id: String): ShareActivity? = current.get()?.takeIf { image?.id == id && !it.isFinishing }
  }
}
