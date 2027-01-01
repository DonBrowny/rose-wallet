package expo.modules.rosereminders

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.SecureRandom

/** A reminder as it is planned: its moment (ms since 1970), what it says, and the token its notification carries. */
internal data class PlannedReminder(val at: Long, val title: String, val text: String, val token: String)

/**
 * What Rose has planned, kept in one small file outside Android's backup: a restored phone has no alarms, so it has no
 * plan either. `reminders` keeps each reminder at the place it was planned at, which is the request code of its alarm;
 * a reminder that has been shown is null there. `shownToken` is the token of the notification in the shade, if any, and
 * `shownAt` the moment of the last reminder that was shown.
 */
internal data class Plan(
  val id: String,
  val color: String,
  val reminders: List<PlannedReminder?>,
  val shownToken: String?,
  val shownAt: Long? = null,
)

internal object PlanFile {
  private const val NAME = "scan-reminders.json"

  private fun file(context: Context) = File(context.noBackupFilesDir, NAME)

  /** The plan, or null when there is none or the file can't be read: then nothing of it can be trusted. */
  fun read(context: Context): Plan? =
    try {
      val file = file(context)
      if (file.exists()) parse(JSONObject(file.readText())) else null
    } catch (_: Exception) {
      null
    }

  /** Writes it whole, or leaves the one before: a file cut short is never read. */
  fun write(context: Context, plan: Plan?) {
    val file = file(context)
    if (plan == null) {
      file.delete()
      return
    }
    val next = File(file.parentFile, "$NAME.new")
    next.writeText(toJson(plan).toString())
    if (!next.renameTo(file)) throw IllegalStateException("The plan of reminders could not be saved")
  }

  private fun parse(json: JSONObject): Plan {
    val list = json.getJSONArray("reminders")
    val reminders = (0 until list.length()).map { index ->
      list.optJSONObject(index)?.let {
        PlannedReminder(it.getLong("at"), it.getString("title"), it.getString("text"), it.getString("token"))
      }
    }
    val shown = if (json.isNull("shownToken")) null else json.getString("shownToken")
    val shownAt = if (json.isNull("shownAt")) null else json.getLong("shownAt")
    return Plan(json.getString("id"), json.getString("color"), reminders, shown, shownAt)
  }

  private fun toJson(plan: Plan): JSONObject {
    val list = JSONArray()
    for (reminder in plan.reminders) {
      list.put(
        reminder?.let {
          JSONObject().put("at", it.at).put("title", it.title).put("text", it.text).put("token", it.token)
        } ?: JSONObject.NULL
      )
    }
    return JSONObject()
      .put("id", plan.id)
      .put("color", plan.color)
      .put("reminders", list)
      .put("shownToken", plan.shownToken ?: JSONObject.NULL)
      .put("shownAt", plan.shownAt ?: JSONObject.NULL)
  }
}

private val random = SecureRandom()

/** 128 random bits as hex: nobody can guess one. */
internal fun randomToken(): String {
  val bytes = ByteArray(16)
  random.nextBytes(bytes)
  return bytes.joinToString("") { "%02x".format(it) }
}
