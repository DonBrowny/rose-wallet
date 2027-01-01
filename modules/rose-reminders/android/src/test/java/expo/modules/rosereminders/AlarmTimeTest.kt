package expo.modules.rosereminders

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AlarmTimeTest {
  private val minute = 60 * 1000L
  private val now = 1_800_000_000_000L

  /** The end of the window Android gives an alarm set at `now` for `trigger` (AOSP's maxTriggerTime()). */
  private fun windowEnd(trigger: Long, now: Long): Long {
    val futurity = trigger - now
    val window = if (futurity < 10_000) 0 else (0.75 * futurity).toLong()
    return minOf(trigger + window, trigger + 60 * minute)
  }

  @Test
  fun `the window ends at the moment, from seconds to two weeks ahead`() {
    val aheads = listOf(30_000L, 2 * minute, 10 * minute, 90 * minute, 139 * minute, 140 * minute, 3 * 24 * 60 * minute, 14 * 24 * 60 * minute)
    for (ahead in aheads) {
      val at = now + ahead
      val trigger = AlarmTime.triggerFor(at, now)
      assertTrue("$ahead ms ahead: not before now", trigger >= now)
      assertTrue("$ahead ms ahead: not after the moment", trigger <= at)
      assertEquals("$ahead ms ahead", at.toDouble(), windowEnd(trigger, now).toDouble(), 2.0)
    }
  }

  @Test
  fun `a day ahead it is set an hour early`() {
    val at = now + 24 * 60 * minute
    assertEquals(at - 60 * minute, AlarmTime.triggerFor(at, now))
  }

  @Test
  fun `a few seconds ahead, or past, it is set for the moment`() {
    assertEquals(now + 15_000, AlarmTime.triggerFor(now + 15_000, now))
    assertEquals(now - minute, AlarmTime.triggerFor(now - minute, now))
  }

  @Test
  fun `it shows from five minutes before its moment, and is set again before that`() {
    val at = now + 60 * minute
    assertFalse(AlarmTime.isTimeToShow(at, at - 5 * minute - 1))
    assertTrue(AlarmTime.isTimeToShow(at, at - 5 * minute))
    assertTrue(AlarmTime.isTimeToShow(at, at + 30 * minute))
  }

  @Test
  fun `set again each time it comes at the start of its window, it shows within five minutes of its moment`() {
    // The worst a busy phone can do: each time, another app's alarm brings it at the earliest.
    val at = now + 60 * minute
    var time = now
    var sets = 0
    while (true) {
      time = AlarmTime.triggerFor(at, time)
      sets++
      if (AlarmTime.isTimeToShow(at, time)) break
    }
    assertTrue("shown ${at - time} ms early", at - time <= 5 * minute)
    assertTrue("set $sets times", sets <= 5)
  }
}
