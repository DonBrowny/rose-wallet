// How much memory the emulator has. With little of it Android ends apps while the flows run: they get slow, and fail at
// another place each time.
import type { Shell } from '../device-data/device-settings'

/** An emulator started with `-memory 4096` reports a little less than that: Android's kernel keeps some. */
const LEAST_KB = 3_500_000

/** The memory of the device in kB, from /proc/meminfo, or undefined when it does not say. */
export function parseTotalMemory(meminfo: string): number | undefined {
  const total = /^MemTotal:\s+(\d+) kB/m.exec(meminfo)?.[1]
  return total ? Number(total) : undefined
}

/** A line to print, or undefined with enough memory, and for a real phone: nobody can give that one more. */
export function memoryWarning(shell: Shell, serial: string): string | undefined {
  if (!serial.startsWith('emulator-')) return undefined
  const total = parseTotalMemory(shell('cat /proc/meminfo'))
  if (!total || total >= LEAST_KB) return undefined
  return (
    `Warning: ${serial} has ${(total / 1024 / 1024).toFixed(1)} GB of memory, which makes the flows slow and can make them ` +
    `fail. Next time, start it with 4 GB: emulator -avd Pixel_9 -memory 4096`
  )
}
