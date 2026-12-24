package expo.modules.rosesplash

import android.app.Activity
import android.content.res.Resources
import android.os.Build
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RoseSplashModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RoseSplash")

    // The theme of the splash screen from the next cold start on. Android draws that screen before the app runs, and
    // keeps this choice itself, by the name of the style, also when the app is updated. The styles come from
    // app.plugin.js: their names must stay the same from one version of the app to the next.
    // Without a name Android forgets the choice, and the splash follows the phone's dark mode. So it always does below
    // Android 12, where an app cannot choose.
    AsyncFunction("setTheme") { name: String? ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@AsyncFunction

      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      activity.splashScreen.setSplashScreenTheme(if (name == null) Resources.ID_NULL else splashStyle(activity, name))
    }.runOnQueue(Queues.MAIN)
  }
}

private fun splashStyle(activity: Activity, name: String): Int {
  val style = activity.resources.getIdentifier("Theme.App.SplashScreen.$name", "style", activity.packageName)
  if (style == Resources.ID_NULL) throw UnknownSplashThemeException(name)
  return style
}

private class UnknownSplashThemeException(name: String) :
  CodedException("The app has no splash screen for the theme '$name'")
