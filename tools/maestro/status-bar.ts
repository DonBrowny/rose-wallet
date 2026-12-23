// The visual baselines of full-screen views depend on the height of the status bar, and the reference emulator does not
// always start with the same one (#190). No device access here: the runner passes its shell in.

import type { Shell } from '../device-data/device-settings'

/** The status bar of the Pixel_9, with its camera cutout, when the baselines were recorded. */
export const BASELINE_STATUS_BAR_PX = 142

/** The space Android gives apps at the top, as `dumpsys window` lists it for the display and again for each user of it. */
const STATUS_BAR_SOURCE = /InsetsSource id=\S+ type=statusBars frame=\[-?\d+,-?\d+\]\[-?\d+,(-?\d+)\]/g

/** The height of the status bar in pixels. undefined when the answer has none, or more than one. */
export function parseStatusBarHeight(windowDump: string): number | undefined {
  const heights = new Set([...windowDump.matchAll(STATUS_BAR_SOURCE)].map(([, bottom]) => Number(bottom)))
  return heights.size === 1 ? [...heights][0] : undefined
}

/**
 * Throws unless the status bar is as high as when the baselines were recorded: a full-screen view would sit a few
 * pixels off all of them. The message says how to get the right height.
 *
 * On some starts of the Pixel_9, Android's system UI measures its bar before it knows the camera cutout, gets 137 px,
 * and keeps that until something makes it measure again. Restarting it does.
 */
export function requireBaselineStatusBar(shell: Shell, serial: string): void {
  const height = parseStatusBarHeight(shell('dumpsys window'))
  if (height === BASELINE_STATUS_BAR_PX) return
  const problem =
    height === undefined
      ? `Could not read the height of the status bar of ${serial}.`
      : `The status bar of ${serial} is ${height} px high, not ${BASELINE_STATUS_BAR_PX} px.`
  throw new Error(`${problem} Nothing was compared or recorded.
The visual baselines were recorded on the Pixel_9 AVD with a status bar of ${BASELINE_STATUS_BAR_PX} px, upright. Some starts of it leave the
bar at 137 px. Restart Android's system UI, wait 10 seconds, and run this again:
  adb -s ${serial} shell am crash com.android.systemui`)
}
