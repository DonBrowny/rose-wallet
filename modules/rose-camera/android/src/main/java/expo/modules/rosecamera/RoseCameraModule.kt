package expo.modules.rosecamera

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import java.io.File

private const val PHOTO_REQUEST = 4252

/**
 * A photo from the phone's own camera app, and the checks of a file that comes in as a receipt. Rose has no camera
 * permission: Android lets an app that does not declare it ask the camera app for a photo.
 */
class RoseCameraModule : Module() {
  private class PhotoRequest(val photo: File, val promise: Promise)

  private val requests = PhotoRequests<PhotoRequest>()

  // For the images that are opened: each takes memory.
  private val oneAtATime = Dispatchers.IO.limitedParallelism(1)

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val copies
    get() = ReceiptCopies(context)

  override fun definition() = ModuleDefinition {
    Name("RoseCamera")

    Function("hasCamera") {
      Intent(MediaStore.ACTION_IMAGE_CAPTURE).resolveActivity(context.packageManager) != null
    }

    // The photo's file:// address, or null when the user came back without one.
    AsyncFunction("takePhoto") { promise: Promise -> takePhoto(promise) }.runOnQueue(Queues.MAIN)

    // The photo that was taken after Android had ended Rose. Given once.
    AsyncFunction("takeWaitingPhoto") { takeWaitingPhoto() }.runOnQueue(Queues.MAIN)

    AsyncFunction("bringIn") Coroutine { uri: String, maxBytes: Double ->
      try {
        val checked = bringIn(context, copies, Uri.parse(uri), maxBytes.toLong(), oneAtATime)
        mapOf(
          "uri" to Uri.fromFile(checked.file).toString(),
          "kind" to checked.kind.name.lowercase(),
          "size" to checked.size.toDouble()
        )
      } catch (e: RefusedException) {
        // Only the kind of error: the message of another app's can have a file's name in it.
        throw CodedException(e.refusal.name, "The file was refused: ${e.cause?.javaClass?.simpleName}", null)
      }
    }

    OnActivityEntersForeground { requests.onRoseInFront() }

    OnActivityResult { _, (requestCode, resultCode) ->
      if (requestCode == PHOTO_REQUEST) onCameraClosed(isTaken = resultCode == Activity.RESULT_OK)
    }
  }

  private fun takePhoto(promise: Promise) {
    if (requests.isCameraOpen) return promise.resolve(null)
    // One that never got an answer.
    if (requests.open != null) onCameraClosed(isTaken = false)

    val photo = copies.newFile()
    val address = copies.addressOf(photo)
    val request = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
      .putExtra(MediaStore.EXTRA_OUTPUT, address)
      // The right to this one file. Reading too, as Android gives by itself: some camera apps open it for both.
      .addFlags(PHOTO_RIGHTS)
      .apply { clipData = ClipData.newRawUri(null, address) }
    copies.expectedPhoto = photo
    try {
      appContext.throwingActivity.startActivityForResult(request, PHOTO_REQUEST)
    } catch (e: Exception) {
      copies.expectedPhoto = null
      // SecurityException: a camera app that takes no request from others.
      if (e !is ActivityNotFoundException && e !is SecurityException) throw e
      throw CodedException("NO_CAMERA_APP", "No camera app answered", e)
    }
    requests.start(PhotoRequest(photo, promise))
  }

  private fun onCameraClosed(isTaken: Boolean) {
    val asked = requests.close()
    val photo = asked?.photo ?: copies.expectedPhoto ?: return
    context.revokeUriPermission(copies.addressOf(photo), PHOTO_RIGHTS)
    if (!isTaken) photo.delete()
    // Rose was ended in between, so nobody waits for the answer: takeWaitingPhoto() gives the photo.
    if (isTaken && asked == null) return
    copies.expectedPhoto = null
    asked?.promise?.resolve(if (isTaken) Uri.fromFile(photo).toString() else null)
  }

  private fun takeWaitingPhoto(): String? {
    if (requests.open != null) return null
    val photo = copies.expectedPhoto?.takeIf(::isWritten) ?: return null
    copies.expectedPhoto = null
    return Uri.fromFile(photo).toString()
  }

  private companion object {
    const val PHOTO_RIGHTS = Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION
  }
}
