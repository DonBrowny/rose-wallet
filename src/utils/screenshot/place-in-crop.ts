import type { ImageBox } from '@/types/read-image'
import type { ScreenshotImage } from '@/types/screenshot'

/** A place inside a view, in percent of the view: right at any width, with nothing to measure. */
export interface PlaceInCrop {
  left: `${number}%`
  top: `${number}%`
  width: `${number}%`
  height: `${number}%`
}

/** What two boxes share, or null when they share nothing. */
function overlap(a: ImageBox, b: ImageBox): ImageBox | null {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const width = Math.min(a.x + a.width, b.x + b.width) - x
  const height = Math.min(a.y + a.height, b.y + b.height) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}

/** The crop, kept inside the image. The whole image when nothing of it is. */
export function cropInImage({ width, height }: Pick<ScreenshotImage, 'width' | 'height'>, crop: ImageBox): ImageBox {
  const whole = { x: 0, y: 0, width, height }
  return overlap(crop, whole) ?? whole
}

/** Where a box of the image lies in a view that shows only the crop. It may reach outside, as the image itself does. */
export function placeInCrop(box: ImageBox, crop: ImageBox): PlaceInCrop {
  return {
    left: `${((box.x - crop.x) / crop.width) * 100}%`,
    top: `${((box.y - crop.y) / crop.height) * 100}%`,
    width: `${(box.width / crop.width) * 100}%`,
    height: `${(box.height / crop.height) * 100}%`,
  }
}

/** Where a mark lies in the crop: the part of it that shows, or null when none does. */
export function markInCrop(mark: ImageBox | undefined, crop: ImageBox): PlaceInCrop | null {
  const shown = mark && overlap(mark, crop)
  return shown ? placeInCrop(shown, crop) : null
}
