package expo.modules.rosereminders

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/**
 * Whether Rose may notify: "allowed", "ask" (Android will still ask the user) or "blocked". On Android 13 and later that
 * is the notification permission; before it, whether notifications are on for Rose. A channel that the user turned off
 * counts as blocked, and so does a build that does not declare the permission (a store build, until #295).
 */
internal object Asking {
  const val PERMISSION = Manifest.permission.POST_NOTIFICATIONS
  private const val PREFERENCES = "rose-reminders"
  private const val ASKED = "asked"

  /**
   * Read while Rose is in front: without an activity Android can't say whether it would still ask, and a state that
   * could be asked reads "blocked".
   */
  fun state(context: Context, activity: Activity?): String {
    // Before Android 13 an app needs no permission to notify, so a store build would otherwise read "allowed".
    if (!Reminders.isDeclared(context)) return "blocked"
    if (!isGranted(context)) return if (canAsk(context, activity)) "ask" else "blocked"
    // Allowed, by an answer or in Android's settings: from now on Android's silence is a refusal.
    markAsked(context)
    val notifications = context.getSystemService(NotificationManager::class.java)
    if (!notifications.areNotificationsEnabled()) return "blocked"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = notifications.getNotificationChannel(Reminders.CHANNEL)
      if (channel?.importance == NotificationManager.IMPORTANCE_NONE) return "blocked"
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        val group = channel?.group?.let { notifications.getNotificationChannelGroup(it) }
        if (group?.isBlocked == true) return "blocked"
      }
    }
    return "allowed"
  }

  /** Whether Android shows its question when Rose asks. Below Android 13 it has none. */
  fun needsQuestion(context: Context): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !isGranted(context) && Reminders.isDeclared(context)

  fun markAsked(context: Context) {
    val preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
    if (!preferences.getBoolean(ASKED, false)) preferences.edit().putBoolean(ASKED, true).apply()
  }

  private fun isGranted(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      context.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED

  /**
   * Android says no more than whether to explain first. Before the first question it says no, and after two answers of
   * "Don't allow" it says no again: only what Rose remembers tells the two apart. So notifications turned off in
   * Android's settings before Rose ever asked read "ask" until Rose asks: Android then answers at once, with no
   * question, and the state is "blocked".
   */
  private fun canAsk(context: Context, activity: Activity?): Boolean {
    if (!Reminders.isDeclared(context)) return false
    val asked = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getBoolean(ASKED, false)
    if (!asked) return true
    return activity?.shouldShowRequestPermissionRationale(PERMISSION) ?: false
  }
}
