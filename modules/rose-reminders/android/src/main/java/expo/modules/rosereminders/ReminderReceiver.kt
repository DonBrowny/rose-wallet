package expo.modules.rosereminders

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Woken by Android at a reminder's moment, for an alarm that Rose planned. It shows the prepared notification and does
 * nothing else: no JavaScript starts and nothing is read. Not exported, so only Rose's own alarms reach it.
 */
class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Reminders.ACTION_SHOW) return
    Reminders.show(context, intent.getStringExtra(Reminders.EXTRA_PLAN), intent.getIntExtra(Reminders.EXTRA_INDEX, -1))
  }
}
