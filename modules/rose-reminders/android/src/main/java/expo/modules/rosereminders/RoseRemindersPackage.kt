package expo.modules.rosereminders

import android.app.Activity
import android.app.Application
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.core.app.OnNewIntentProvider
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * The last intent that opened Rose from one of its reminders, in this process. Seen by Android's own callbacks, before
 * any module exists and whatever Expo does with it: Expo tells its listeners of a new intent only once the app has
 * loaded, and Android hands the tap to a window it makes again (after Rose was ended) as such a new intent.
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
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(
      object : ApplicationLifecycleListener {
        override fun onCreate(application: Application) =
          application.registerActivityLifecycleCallbacks(WindowWatcher)
      }
    )

  // Once the app has loaded, React Native takes a new intent itself, and Android's listeners above hear nothing.
  override fun createReactActivityLifecycleListeners(activityContext: Context): List<ReactActivityLifecycleListener> =
    listOf(
      object : ReactActivityLifecycleListener {
        override fun onNewIntent(intent: Intent): Boolean {
          Openings.see(intent)
          return false
        }
      }
    )
}

/** Sees the intent of each of Rose's windows as it is made, and each new intent it is given before the app loads. */
private object WindowWatcher : Application.ActivityLifecycleCallbacks {
  override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {
    Openings.see(activity.intent)
    (activity as? OnNewIntentProvider)?.addOnNewIntentListener { Openings.see(it) }
  }

  override fun onActivityStarted(activity: Activity) {}

  override fun onActivityResumed(activity: Activity) {}

  override fun onActivityPaused(activity: Activity) {}

  override fun onActivityStopped(activity: Activity) {}

  override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) {}

  override fun onActivityDestroyed(activity: Activity) {}
}
