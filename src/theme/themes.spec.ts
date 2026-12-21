import { themeNames } from '@/unistyles'
import { existsSync } from 'fs'
import path from 'path'
import { processColor } from 'react-native'
import appConfig from '../../app.config'
import { dark } from './dark'
import { extraDark } from './extra-dark'
import { legacy } from './legacy'
import { light } from './light'
import { spacing, typography } from './scales'

// React Native's own parser for the boxShadow style. It has no type declarations.
const processBoxShadow = jest.requireActual<{ default: (value: string) => unknown[] }>(
  'react-native/Libraries/StyleSheet/processBoxShadow'
).default

const themes = { light, dark, extraDark }

// The font files the expo-font plugin embeds. On Android a font family is named after its file.
const fontPlugin = appConfig.plugins?.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-font')
const embeddedFontFiles: string[] = Array.isArray(fontPlugin) ? fontPlugin[1].fonts : []
const embeddedFonts = embeddedFontFiles.map((file) => path.basename(file, '.ttf'))

function keyPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix]
  return Object.entries(value).flatMap(([key, child]) => keyPaths(child, prefix ? `${prefix}.${key}` : key))
}

// WCAG's contrast ratio of two #rrggbb colours.
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [red, green, blue] = [1, 3, 5].map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16) / 255
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('themes', () => {
  it('registers light, dark and extraDark, in that order', () => {
    expect(themeNames).toEqual(['light', 'dark', 'extraDark'])
  })

  it.each(Object.entries(themes))('%s has the same keys as light', (_, theme) => {
    expect(keyPaths(theme).sort()).toEqual(keyPaths(light).sort())
  })

  it.each(Object.entries(themes))('%s shares the type scale, spacing and legacy theme', (_, theme) => {
    expect(theme.typography).toBe(typography)
    expect(theme.spacing).toBe(spacing)
    expect(theme.legacy).toBe(legacy)
  })

  it.each(Object.entries(themes))('%s has colours React Native can read', (_, theme) => {
    const colors = [
      ...Object.values(theme.colors),
      ...theme.categories.flatMap((category) => [category.icon, category.tint]),
      ...Object.values(theme.categoryNeutral),
    ]

    for (const color of colors) {
      expect({ color, parsed: processColor(color) }).not.toEqual({ color, parsed: null })
    }
  })

  it.each(Object.entries(themes))(
    '%s draws the neutral category tile in textSubtle and iconSubtle, unfilled',
    (_, theme) => {
      expect(theme.categoryNeutral).toEqual({
        icon: theme.colors.textSubtle,
        border: theme.colors.iconSubtle,
        tint: 'transparent',
      })
    }
  )

  // Large text needs 3:1 (WCAG 1.4.3): the empty 0 is drawn at 52 dp.
  it.each(Object.entries(themes))('%s draws an empty amount in iconSubtle, 3:1 or more on the screen', (_, theme) => {
    expect(theme.colors.amountPlaceholder).toBe(theme.colors.iconSubtle)
    expect(contrast(theme.colors.amountPlaceholder, theme.colors.bgScreen)).toBeGreaterThanOrEqual(3)
  })

  it.each(Object.entries(themes))('%s has shadows React Native can read', (_, theme) => {
    for (const { boxShadow } of Object.values(theme.elevation)) {
      if (boxShadow === 'none') continue
      expect({ boxShadow, parsed: processBoxShadow(boxShadow).length > 0 }).toEqual({ boxShadow, parsed: true })
    }
  })

  // A card's ring was once left in an old line colour when lineDefault changed (#139).
  it.each(Object.entries(themes))('%s draws the card ring in lineDefault', (_, theme) => {
    // The ring is the last layer: `…,0 0 0 1px <colour>`.
    const ring = theme.elevation.card.boxShadow.match(/(?:^|,)0 0 0 1px ([^,]+)$/)?.[1]

    expect(ring).toBe(theme.colors.lineDefault)
  })

  // The outline is a border, not a `0 0 0 1px` shadow ring: React Native draws no boxShadow below
  // Android 9 (API 28), and minSdk is 24, so a ring would leave the dialog unedged there (#98).
  it('outlines a dialog with a lineDefault border in the dark themes, where a shadow alone does not show', () => {
    expect(light.elevation.dialog).toEqual({
      boxShadow: '0 20px 50px rgba(35,78,75,.28)',
      borderWidth: 0,
      borderColor: 'transparent',
    })
    expect(dark.elevation.dialog).toEqual({
      boxShadow: '0 20px 50px rgba(0,0,0,.5)',
      borderWidth: 1,
      borderColor: dark.colors.lineDefault,
    })
    expect(extraDark.elevation.dialog).toEqual({
      boxShadow: 'none',
      borderWidth: 1,
      borderColor: extraDark.colors.lineDefault,
    })
  })

  it.each(Object.entries(themes))('%s names only fonts that app.config.ts embeds', (_, theme) => {
    const { display, body, mono } = theme.fonts
    const names = [...Object.values(display), ...Object.values(body), mono]

    for (const name of names) {
      expect(embeddedFonts).toContain(name)
    }
  })

  it('the legacy theme names only fonts that app.config.ts embeds', () => {
    for (const name of Object.values(legacy.typography.family)) {
      expect(embeddedFonts).toContain(name)
    }
  })

  it('embeds only font files that exist', () => {
    for (const file of embeddedFontFiles) {
      expect({ file, exists: existsSync(path.join(__dirname, '../..', file)) }).toEqual({ file, exists: true })
    }
  })

  it('has 61 colours and 10 category slots in each theme', () => {
    for (const theme of Object.values(themes)) {
      expect(Object.keys(theme.colors)).toHaveLength(61)
      expect(theme.categories).toHaveLength(10)
    }
  })
})
