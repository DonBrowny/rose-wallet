package expo.modules.rosereminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Woken by Android when an alarm that Rose planned comes. It sets the alarm again closer to the reminder's moment, or
 * shows the prepared notification, and does nothing else: no JavaScript starts and nothing is read. Not exported, so only Rose's own alarms reach it.
 */
class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Reminders.ACTION_SHOW) return
    Reminders.arrive(context, intent.getStringExtra(Reminders.EXTRA_PLAN), intent.getIntExtra(Reminders.EXTRA_INDEX, -1))
  }
}
