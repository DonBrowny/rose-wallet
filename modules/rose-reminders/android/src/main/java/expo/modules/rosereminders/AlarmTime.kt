package expo.modules.rosereminders

/**
 * When to set a reminder's alarm so that it comes close to its moment, with no exact alarm (#294).
 *
 * Android brings an alarm set with setAndAllowWhileIdle within a window after the time it was set for: three quarters of
 * the time from now to then, and at most an hour (`maxTriggerTime()` in AOSP's AlarmManagerService). On an idle phone it
 * comes at the very end of that window (measured on the Pixel 9 in #292); on a busy one it can come with another app's
 * alarm anywhere inside it.
 *
 * So the alarm is set earlier, for the window to end at the reminder's moment. When it comes more than
 * [EARLY_ENOUGH_MS] too early, the receiver sets it again from then, with a window that ends at the moment once more
 * (three to four times at most from an hour ahead). A reminder thus comes at most [EARLY_ENOUGH_MS] before its moment,
 * and on an idle phone at it. While the phone rests, Android limits how often an app's allow-while-idle alarms fire, so
 * an alarm set again there can come some minutes after the moment: never later than one set only once (#292).
 */
internal object AlarmTime {
  /** Shown from this long before its moment: nobody minds a reminder some minutes early. */
  const val EARLY_ENOUGH_MS = 5 * 60 * 1000L

  /** Android's longest window for an alarm that is not repeated. */
  private const val MAX_WINDOW_MS = 60 * 60 * 1000L

  /** Under this much time ahead Android gives no window at all (MIN_FUZZABLE_INTERVAL is 10 s). */
  private const val NO_WINDOW_MS = 20 * 1000L

  /** The share of the time ahead that Android adds as a window. */
  private const val WINDOW_SHARE = 0.75

  /**
   * The time to set the alarm for, so that its window ends at `at`: with the whole hour of window when the moment is
   * far enough ahead, else the point where three quarters of the time to it reach the moment.
   */
  fun triggerFor(at: Long, now: Long): Long {
    val ahead = at - now
    if (ahead <= NO_WINDOW_MS) return at
    // With t the trigger: t + min(0.75 (t - now), 1 h) = at.
    val farAhead = (MAX_WINDOW_MS / WINDOW_SHARE).toLong() + MAX_WINDOW_MS
    if (ahead >= farAhead) return at - MAX_WINDOW_MS
    return now + (ahead / (1 + WINDOW_SHARE)).toLong()
  }

  /** Whether an alarm that comes at `now` shows its reminder, or is set again closer to `at`. */
  fun isTimeToShow(at: Long, now: Long): Boolean = at - now <= EARLY_ENOUGH_MS
}
