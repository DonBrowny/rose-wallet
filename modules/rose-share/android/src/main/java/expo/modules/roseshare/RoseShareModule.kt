package expo.modules.roseshare

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RoseShareModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  /** Whether the window in front is the share sheet's, and not Rose's own. */
  private val isShareInFront
    get() = appContext.currentActivity is ShareActivity

  override fun definition() = ModuleDefinition {
    Name("RoseShare")

    // A second share took the place of the one in the sheet; Android's Back; the other of Rose's two windows came up.
    Events("onShare", "onBack", "onWindowChange")

    OnStartObserving("onShare") { ShareActivity.onShare = { sendEvent("onShare") } }
    OnStopObserving("onShare") { ShareActivity.onShare = null }

    OnStartObserving("onBack") { ShareActivity.onBack = { sendEvent("onBack") } }
    OnStopObserving("onBack") { ShareActivity.onBack = null }

    OnActivityEntersForeground { sendEvent("onWindowChange") }
    Function("isShareInFront") { isShareInFront }

    // Not async either: it is asked right before and after a write.
    Function("isInFront") { id: String -> ShareActivity.isInFront(id) }

    // The image the sheet is about, once it is copied, and which one of the share it is. No `uri` when Rose could not
    // open the image.
    AsyncFunction("getShare") Coroutine { ->
      var share = ShareActivity.image
      var uri = share?.uri()
      // Another share can have taken its place while the image was copied.
      while (share !== ShareActivity.image) {
        share = ShareActivity.image
        uri = share?.uri()
      }
      share?.let {
        mapOf(
          "id" to it.id,
          "uri" to uri?.toString(),
          "position" to it.position,
          "count" to it.count,
          "shared" to it.shared,
        )
      }
    }

    // From here on JavaScript answers Back and taps.
    AsyncFunction("sheetShown") { id: String ->
      ShareActivity.forShare(id)?.sheetShown()
    }.runOnQueue(Queues.MAIN)

    // From keep to letGo the copy of the image stays, whatever becomes of the window. Not async: when keep returns,
    // nothing the user does can come before it.
    Function("keep") { id: String -> SharedImage.find(id)?.keep() }
    Function("letGo") { id: String -> SharedImage.find(id)?.letGo() }

    // Shows the app that shared again, and leaves every image of the share. Nothing when another share has taken its
    // place.
    AsyncFunction("close") { id: String ->
      ShareActivity.forShare(id)?.finish()
    }.runOnQueue(Queues.MAIN)

    // The user answered this image's sheet: the next image of the share, or the window closes after the last.
    AsyncFunction("next") { id: String ->
      ShareActivity.forShare(id)?.showNext()
    }.runOnQueue(Queues.MAIN)

    // Rose itself, in place of the sheet.
    AsyncFunction("openApp") { id: String ->
      ShareActivity.forShare(id)?.let { activity ->
        activity.packageManager.getLaunchIntentForPackage(activity.packageName)?.let(activity::startActivity)
        activity.finish()
      }
    }.runOnQueue(Queues.MAIN)

    // The theme chosen in the app, for the scrim of the next share. None: by the phone's mode.
    AsyncFunction("setTheme") { name: String? -> saveTheme(context, name) }
  }
}
