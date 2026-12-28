package expo.modules.roseshare

import android.content.Context
import android.content.res.Resources
import android.graphics.Color

private const val PREFERENCES = "rose_share"
private const val THEME = "theme"

/**
 * The scrim of the theme in use. React is not there yet when it is drawn, so the app says beforehand which theme was
 * chosen. With none chosen it is the light or the dark one, by the phone's mode. The colours come from app.plugin.js.
 */
internal fun scrimColor(context: Context): Int {
  val chosen = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getString(THEME, null)
  val color = chosen?.let { colorId(context, "rose_share_scrim_$it") } ?: colorId(context, "rose_share_scrim")
  return color?.let(context::getColor) ?: Color.TRANSPARENT
}

internal fun saveTheme(context: Context, name: String?) {
  context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit().putString(THEME, name).apply()
}

private fun colorId(context: Context, name: String): Int? =
  context.resources.getIdentifier(name, "color", context.packageName).takeIf { it != Resources.ID_NULL }
