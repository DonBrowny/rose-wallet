import { themeNames } from '@/unistyles'
import { processColor } from 'react-native'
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

function keyPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix]
  return Object.entries(value).flatMap(([key, child]) => keyPaths(child, prefix ? `${prefix}.${key}` : key))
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
    ]

    for (const color of colors) {
      expect({ color, parsed: processColor(color) }).not.toEqual({ color, parsed: null })
    }
  })

  it.each(Object.entries(themes))('%s has shadows React Native can read', (_, theme) => {
    for (const { boxShadow } of Object.values(theme.elevation)) {
      if (boxShadow === 'none') continue
      expect({ boxShadow, parsed: processBoxShadow(boxShadow).length > 0 }).toEqual({ boxShadow, parsed: true })
    }
  })

  it('has 57 colours and 10 category slots in each theme', () => {
    for (const theme of Object.values(themes)) {
      expect(Object.keys(theme.colors)).toHaveLength(57)
      expect(theme.categories).toHaveLength(10)
    }
  })
})
