import type { ImageBox, ImageLine } from '@/types/read-image'

/** Two boxes are side by side when they share at least half of the lower one's height. */
const SIDE_BY_SIDE = 0.5

function isBeside(a: ImageBox, b: ImageBox): boolean {
  const shared = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return shared > 0 && shared >= SIDE_BY_SIDE * Math.min(a.height, b.height)
}

/**
 * The lines as a person reads them: from top to bottom, and from left to right where they are side by side. The model
 * gives them by block of text, so what is at the right of a value can come long after it. A line joins a row only when it
 * is beside every line in it: a tall icon can stand beside two lines that are one above the other.
 */
export function orderLines(lines: readonly ImageLine[]): ImageLine[] {
  const rows: ImageLine[][] = []
  for (const line of [...lines].sort((a, b) => a.box.y - b.box.y)) {
    const row = rows.at(-1)
    if (row?.every((other) => isBeside(other.box, line.box))) row.push(line)
    else rows.push([line])
  }
  return rows.flatMap((row) => row.sort((a, b) => a.box.x - b.box.x))
}
