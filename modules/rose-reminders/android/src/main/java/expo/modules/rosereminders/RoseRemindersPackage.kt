package expo.modules.rosereminders

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * The last intent that opened Rose from one of its reminders, in this process. Seen as the main window starts, before
 * any module exists: a development build's launcher can start the window again with an intent of its own.
 */
internal object Openings {
  @Volatile var last: Intent? = null
    private set

  fun see(intent: Intent?) {
    if (intent?.action == Reminders.ACTION_OPEN) last = intent
  }

  fun forget() {
    last = null
  }
}

class RoseRemindersPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(
      object : ReactActivityLifecycleListener {
        override fun onCreate(activity: Activity, savedInstanceState: Bundle?) = Openings.see(activity.intent)

        override fun onNewIntent(intent: Intent): Boolean {
          Openings.see(intent)
          return false
        }
      }
    )
}
