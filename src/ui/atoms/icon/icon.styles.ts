import type { AppTheme } from '@/theme/light'

/** A colour slot of the theme, by name: textPrimary, iconSubtle, brandLink, warningIcon… */
export type ColorToken = keyof AppTheme['colors']

/**
 * An icon's colour: a theme colour by name, or a function of the theme for colours that are not in
 * theme.colors, such as a category's: `(theme) => categoryColors(theme, 'food').icon`.
 */
export type IconColor = ColorToken | ((theme: AppTheme) => string)

// An icon takes its colour as a prop, not a style, so there is no stylesheet here: Icon resolves the
// colour from the theme with this function.
export function resolveIconColor(theme: AppTheme, color: IconColor): string {
  return typeof color === 'function' ? color(theme) : theme.colors[color]
}

// The designs draw Phosphor icons in their regular weight: a 1.5 px line on a 24 px icon. Lucide
// draws 2 px by default.
export const ICON_STROKE_WIDTH = 1.5

export const ICON_SIZE = 20
