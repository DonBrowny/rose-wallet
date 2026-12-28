import type { ImageBox } from '@/types/screenshot'

interface Size {
  width: number
  height: number
}

/** The box in pixels of a smaller or larger copy of the image: whole pixels, rounded outwards, inside the copy. */
export function scaleBox(box: ImageBox, from: Size, to: Size): ImageBox {
  const across = to.width / from.width
  const down = to.height / from.height
  const within = (value: number, most: number) => Math.min(Math.max(value, 0), most)
  const x = within(Math.floor(box.x * across), to.width)
  const y = within(Math.floor(box.y * down), to.height)
  return {
    x,
    y,
    width: within(Math.ceil((box.x + box.width) * across), to.width) - x,
    height: within(Math.ceil((box.y + box.height) * down), to.height) - y,
  }
}
