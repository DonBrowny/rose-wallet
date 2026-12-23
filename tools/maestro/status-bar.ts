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
 * pixels off all of them. The message says what that means for this run (`outcome`), and how to get the right height.
 *
 * Some starts of the Pixel_9 leave the bar at 137 px. Probably Android's system UI measured it before it knew the camera
 * cutout: that is not proven, but restarting the system UI puts it right. That command is only for an emulator. On a
 * phone it would close what its owner has open, and a phone has no baselines anyway.
 */
export function requireBaselineStatusBar(
  shell: Shell,
  serial: string,
  outcome = 'Nothing was compared or recorded.'
): void {
  const height = parseStatusBarHeight(shell('dumpsys window'))
  if (height === BASELINE_STATUS_BAR_PX) return
  const problem =
    height === undefined
      ? `Could not read the height of the status bar of ${serial}.`
      : `The status bar of ${serial} is ${height} px high, not ${BASELINE_STATUS_BAR_PX} px.`
  const recordedOn = `The visual baselines were recorded on the Pixel_9 AVD with a status bar of ${BASELINE_STATUS_BAR_PX} px, upright.`
  const advice = serial.startsWith('emulator-')
    ? `Some starts of it leave the bar at 137 px. Restart Android's system UI, wait 10 seconds, and run this again:
  adb -s ${serial} shell am crash com.android.systemui`
    : `${serial} is not an emulator. Run this on the Pixel_9 AVD: -s <serial> picks the device.`
  throw new Error(`${problem} ${outcome}\n${recordedOn}\n${advice}`)
}
