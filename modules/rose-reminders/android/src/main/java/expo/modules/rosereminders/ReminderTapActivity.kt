package expo.modules.rosereminders

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/**
 * What a tap on a reminder opens: it notes the tap and opens Rose as its icon does, without a window of its own. Not
 * exported, so only the notification's own intent reaches it. It is Rose's own window and not Rose's main one, because
 * a new intent to the main window can reach the app late or not at all (a development build's launcher starts that
 * window again with an intent of its own).
 */
class ReminderTapActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (savedInstanceState == null && intent?.action == Reminders.ACTION_OPEN) {
      Reminders.noteTap(this, intent.getStringExtra(Reminders.EXTRA_TOKEN))
    }
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    finish()
  }
}
