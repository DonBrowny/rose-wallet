package expo.modules.rosereminders

import android.app.TimePickerDialog
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.text.format.DateFormat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import expo.modules.interfaces.permissions.PermissionsResponseListener

class NewReminder : Record {
  /** Milliseconds since 1970. */
  @Field val at: Double = 0.0

  @Field val title: String = ""

  @Field val text: String = ""
}

class RoseRemindersModule : Module() {
  /** Closes the time picker that is open, as Cancel does. */
  private var closeOpenPicker: (() -> Unit)? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("RoseReminders")

    Function("isAvailable") { Reminders.isDeclared(context) }

    AsyncFunction("state") { Asking.state(context, appContext.currentActivity) }

    // Android's own question, where it still asks; it resolves to the state after the answer. Where there is no
    // question (before Android 13, allowed already, a store build) it resolves to the state at once.
    AsyncFunction("ask") { promise: Promise ->
      val context = context
      if (!Asking.needsQuestion(context)) {
        promise.resolve(Asking.state(context, appContext.currentActivity))
        return@AsyncFunction
      }
      Reminders.makeChannel(context)
      val permissions = appContext.permissions ?: throw Exceptions.PermissionsModuleNotFound()
      permissions.askForPermissions(
        PermissionsResponseListener {
          Asking.markAsked(context)
          promise.resolve(Asking.state(context, appContext.currentActivity))
        },
        Asking.PERMISSION
      )
    }.runOnQueue(Queues.MAIN)

    // Android's settings of Rose's notifications.
    AsyncFunction("openSettings") {
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val intent =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
        } else {
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.packageName, null))
        }
      activity.startActivity(intent)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("plan") { reminders: List<NewReminder>, color: String ->
      if (!Reminders.isDeclared(context)) throw NotInThisBuildException()
      Reminders.plan(context, reminders.map { NewReminderData(it.at.toLong(), it.title, it.text) }, color)
    }

    AsyncFunction("planned") {
      Reminders.planned(context).map { mapOf("at" to it.at.toDouble(), "title" to it.title, "text" to it.text) }
    }

    AsyncFunction("clear") { Reminders.clear(context) }

    // Once: whether Rose was opened by a tap on its own reminder, since this was last asked.
    AsyncFunction("openedByReminder") { Reminders.takeOpenedByReminder() }

    // Android's own time picker, in 12 or 24 hours as the phone is set, and in the colours of the theme the app is
    // drawn in: its style from app.plugin.js. A build without that style draws Android's own picker, in the night mode
    // that ThemeRoot gives the activity. Resolves to the time, or to null when it is closed.
    AsyncFunction("pickTime") { hour: Int, minute: Int, theme: String?, promise: Promise ->
      if (hour !in 0..23 || minute !in 0..59) throw NotATimeException(hour, minute)
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      closeOpenPicker?.invoke()
      var isAnswered = false
      val dialog = TimePickerDialog(
        activity,
        pickerStyle(activity, theme),
        { _, pickedHour, pickedMinute ->
          if (isAnswered) return@TimePickerDialog
          isAnswered = true
          promise.resolve(mapOf("hour" to pickedHour, "minute" to pickedMinute))
        },
        hour,
        minute,
        DateFormat.is24HourFormat(activity)
      )
      // This picker's own closer. A picker that replaced this one has its own: a late dismiss of this one leaves it.
      var closer: (() -> Unit)? = null
      fun close() {
        if (closeOpenPicker === closer) closeOpenPicker = null
        if (isAnswered) return
        isAnswered = true
        promise.resolve(null)
      }
      dialog.setOnDismissListener { close() }
      // A window that goes with the picker open never calls the listener: the answer is "closed" then too.
      closer = {
        close()
        dialog.dismiss()
      }
      closeOpenPicker = closer
      dialog.show()
    }.runOnQueue(Queues.MAIN)

    OnActivityDestroys { closeOpenPicker?.invoke() }
  }
}

/** The style of the theme, made by app.plugin.js, or 0 (Android's own) when this build has none of that name. */
private fun pickerStyle(context: Context, theme: String?): Int {
  if (theme == null) return 0
  return context.resources.getIdentifier("Theme.Rose.TimePicker.$theme", "style", context.packageName)
}

private class NotInThisBuildException :
  CodedException("NOT_IN_THIS_BUILD", "This build does not declare the notification permission", null)

private class NotATimeException(hour: Int, minute: Int) :
  CodedException("NOT_A_TIME", "$hour:$minute is no time of day", null)
