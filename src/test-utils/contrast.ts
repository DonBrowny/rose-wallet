/** A colour with its opacity, as [red, green, blue, alpha]: 0 to 255, and alpha 0 to 1. */
export type Rgba = [number, number, number, number]

/** The forms the themes use: #rrggbb, rgba(r,g,b,.5) and transparent. Throws on any other. */
export function parseColor(color: string): Rgba {
  if (color === 'transparent') return [0, 0, 0, 0]
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    const [red, green, blue] = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
    return [red, green, blue, 1]
  }
  const parts = color
    .match(/^rgba\(([^)]+)\)$/)?.[1]
    .split(',')
    .map(Number)
  if (parts?.length === 4 && parts.every(Number.isFinite)) return parts as Rgba
  throw new Error(`Unknown colour: ${color}`)
}

/** What is seen when `top`, drawn at `opacity`, lies on an opaque colour. */
export function layOver(top: Rgba, ground: Rgba, opacity = 1): Rgba {
  const alpha = top[3] * opacity
  const mix = (index: number) => top[index] * alpha + ground[index] * (1 - alpha)
  return [mix(0), mix(1), mix(2), 1]
}

function luminance([red, green, blue]: Rgba): number {
  const [r, g, b] = [red, green, blue].map((value) => {
    const channel = value / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG's contrast ratio of two opaque colours, 1 to 21. */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}
