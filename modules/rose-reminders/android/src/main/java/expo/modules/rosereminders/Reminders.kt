package expo.modules.rosereminders

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.util.Log

/** A reminder as the app gives it. */
internal data class NewReminderData(val at: Long, val title: String, val text: String)

/**
 * Plans, shows and clears the reminders. Everything here runs while Rose is open, except arrive(), which Android calls
 * through ReminderReceiver when a reminder's alarm comes: it sets the alarm again closer to the moment, or shows what was
 * prepared, and does nothing else.
 *
 * Each reminder is one alarm that Android may bring late, also while the phone rests (setAndAllowWhileIdle). No exact
 * alarm: that permission is meant for alarm clocks. It is set early enough for Android's window to end at the reminder's
 * moment, and set again when it comes too early (AlarmTime), so a reminder comes close to its time. Android forgets every alarm when the phone restarts, and nothing here
 * plans them again (the open question on #296). The plan file outlives a restart, so a receiver of BOOT_COMPLETED that
 * sets the alarms of its reminders again, as plan() does, would be all it takes.
 */
internal object Reminders {
  const val CHANNEL = "scan-reminders"
  private const val CHANNEL_NAME = "Scan reminders"
  private const val NOTIFICATION_TAG = "scan-reminder"
  private const val NOTIFICATION_ID = 1

  const val ACTION_SHOW = "expo.modules.rosereminders.SHOW"
  const val ACTION_OPEN = "expo.modules.rosereminders.OPEN"
  const val EXTRA_PLAN = "expo.modules.rosereminders.PLAN"
  const val EXTRA_INDEX = "expo.modules.rosereminders.INDEX"
  const val EXTRA_TOKEN = "expo.modules.rosereminders.TOKEN"

  private const val TAG = "RoseReminders"

  /** The module and the receiver read and write the plan file in the same process: one at a time. */
  private val lock = Any()

  /** Whether this build declares the notification permission. A store build does not until #295. */
  fun isDeclared(context: Context): Boolean =
    try {
      context.packageManager
        .getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
        .requestedPermissions
        ?.contains(Manifest.permission.POST_NOTIFICATIONS) == true
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }

  /** Replaces everything that was planned. The notification in the shade stays, and so does its token. */
  fun plan(context: Context, reminders: List<NewReminderData>, color: String) {
    // Thrown here, before anything changes: an alarm must not fire into a notification that can't be made.
    Color.parseColor(color)
    synchronized(lock) {
      val before = PlanFile.read(context)
      cancelAlarms(context, before)
      // A reminder that came a little before its moment is not shown a second time by a plan made before that moment.
      val shownAt = before?.shownAt
      val plan = Plan(
        id = randomToken(),
        color = color,
        reminders = reminders.filter { it.at != shownAt }.map { PlannedReminder(it.at, it.title, it.text, randomToken()) },
        shownToken = before?.shownToken,
        shownAt = shownAt,
      )
      PlanFile.write(context, plan)
      makeChannel(context)
      val now = System.currentTimeMillis()
      plan.reminders.forEachIndexed { index, reminder ->
        if (reminder != null) arm(context, plan.id, index, reminder.at, now)
      }
    }
  }

  /**
   * The one place that sets an alarm: early enough for the window Android gives it to end at the reminder's moment
   * (AlarmTime.triggerFor()). Setting it again for the same place replaces the one before.
   */
  private fun arm(context: Context, planId: String, index: Int, at: Long, now: Long) {
    val alarm = alarmIntent(context, index, PendingIntent.FLAG_UPDATE_CURRENT, planId)!!
    context.getSystemService(AlarmManager::class.java)
      .setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, AlarmTime.triggerFor(at, now), alarm)
  }

  /**
   * The reminders that Android still has an alarm for, by their moment. After a restart of the phone it has none, and
   * the plan is forgotten.
   */
  fun planned(context: Context): List<PlannedReminder> =
    synchronized(lock) {
      val plan = PlanFile.read(context) ?: return emptyList()
      val alive = plan.reminders.withIndex().filter { (index, reminder) ->
        reminder != null && alarmIntent(context, index, PendingIntent.FLAG_NO_CREATE) != null
      }
      if (alive.isEmpty() && plan.reminders.any { it != null }) {
        PlanFile.write(context, plan.copy(reminders = emptyList()))
      }
      alive.mapNotNull { it.value }.sortedBy { it.at }
    }

  /** Nothing planned, and nothing of Rose in the shade. */
  fun clear(context: Context) {
    synchronized(lock) {
      cancelAlarms(context, PlanFile.read(context))
      PlanFile.write(context, null)
      context.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_TAG, NOTIFICATION_ID)
    }
  }

  /**
   * A reminder's alarm came (ReminderReceiver). More than a few minutes before its moment it is set again, closer to it;
   * else the reminder shows. A reminder of a plan that was replaced shows nothing.
   */
  fun arrive(context: Context, planId: String?, index: Int) {
    synchronized(lock) {
      // An alarm of a plan that was replaced while it was on its way: the alarm at its place is the new plan's now.
      val plan = PlanFile.read(context) ?: return
      if (plan.id != planId) return
      val reminder = plan.reminders.getOrNull(index) ?: return
      val now = System.currentTimeMillis()
      if (!AlarmTime.isTimeToShow(reminder.at, now)) {
        arm(context, plan.id, index, reminder.at, now)
        return
      }
      alarmIntent(context, index, PendingIntent.FLAG_NO_CREATE)?.cancel()
      PlanFile.write(
        context,
        plan.copy(
          reminders = plan.reminders.mapIndexed { at, it -> if (at == index) null else it },
          shownToken = reminder.token,
          shownAt = reminder.at,
        )
      )
      // No title, no text and no amount in the log: only how late Android brought it.
      Log.i(TAG, "A reminder came ${now - reminder.at} ms after its moment")
      makeChannel(context)
      // The same tag and id each time: a new one takes the place of the one that is still there.
      context.getSystemService(NotificationManager::class.java)
        .notify(NOTIFICATION_TAG, NOTIFICATION_ID, notification(context, reminder, plan.color))
    }
  }

  /** Whether a tap on Rose's reminder opened Rose since this was last asked. In memory: a new process has no tap. */
  @Volatile private var isTapped = false

  /**
   * A tap on the reminder in the shade (ReminderTapActivity). It counts when it carries the token of that reminder,
   * which is then forgotten: a reminder opens Rose "by its reminder" once.
   */
  fun noteTap(context: Context, token: String?) {
    synchronized(lock) {
      val plan = PlanFile.read(context) ?: return
      if (token == null || plan.shownToken != token) return
      PlanFile.write(context, plan.copy(shownToken = null))
      isTapped = true
    }
  }

  /** Once: whether Rose's own reminder opened Rose since this was last asked. Nothing another app sends makes it so. */
  fun takeOpenedByReminder(): Boolean =
    synchronized(lock) {
      val was = isTapped
      isTapped = false
      was
    }

  fun makeChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    // The phone's notification sound, and no pop-up over other apps. Android keeps what the user changes; making it
    // again changes nothing. How it shows on the lock screen is the notification's own (setVisibility below): Android
    // takes no lock screen setting of a channel from an app.
    val channel = NotificationChannel(CHANNEL, CHANNEL_NAME, NotificationManager.IMPORTANCE_DEFAULT)
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }

  private fun notification(context: Context, reminder: PlannedReminder, color: String): Notification {
    val open = Intent(context, ReminderTapActivity::class.java)
      .setAction(ACTION_OPEN)
      .putExtra(EXTRA_TOKEN, reminder.token)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val tap = PendingIntent.getActivity(
      context,
      0,
      open,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Notification.Builder(context, CHANNEL)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(context).setDefaults(Notification.DEFAULT_SOUND)
      }
    return builder
      .setSmallIcon(R.drawable.rose_reminder)
      .setColor(Color.parseColor(color))
      .setContentTitle(reminder.title)
      .setContentText(reminder.text)
      .setContentIntent(tap)
      .setAutoCancel(true)
      .setCategory(Notification.CATEGORY_REMINDER)
      // In full on the lock screen, also where it hides what notifications say: it says no amount and no name.
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setShowWhen(true)
      .build()
  }

  /** The alarm of the reminder at this place. With FLAG_NO_CREATE: null when Android has none. */
  private fun alarmIntent(context: Context, index: Int, flag: Int, planId: String? = null): PendingIntent? {
    // The plan's id is an extra, which Android does not compare: the place alone finds the alarm.
    val intent = Intent(context, ReminderReceiver::class.java)
      .setAction(ACTION_SHOW)
      .putExtra(EXTRA_PLAN, planId)
      .putExtra(EXTRA_INDEX, index)
    return PendingIntent.getBroadcast(context, index, intent, flag or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun cancelAlarms(context: Context, plan: Plan?) {
    val alarms = context.getSystemService(AlarmManager::class.java)
    plan?.reminders?.indices?.forEach { index ->
      alarmIntent(context, index, PendingIntent.FLAG_NO_CREATE)?.let {
        alarms.cancel(it)
        it.cancel()
      }
    }
  }
}
