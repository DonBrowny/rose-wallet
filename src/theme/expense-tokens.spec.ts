import { TRANSACTION_SOURCES } from '@/db/schema'
import { readFileSync } from 'fs'
import { Sparkles } from 'lucide-react-native'
import { join } from 'path'
import { dark } from './dark'
import {
  CATEGORIES,
  type CategoryKey,
  categoryColors,
  gaugeEndColor,
  PACE_ICON,
  paceColors,
  slotColors,
  SOURCES,
} from './expense-tokens'
import { extraDark } from './extra-dark'
import { light } from './light'
import type { PaceState } from './pace'

const themes = { light, dark, extraDark }
const paceStates: PaceState[] = ['fresh', 'under', 'on', 'ahead', 'over']
const source = readFileSync(join(__dirname, 'expense-tokens.ts'), 'utf8')

describe('expense tokens', () => {
  it('holds no colour value', () => {
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(source).not.toMatch(/\b(rgba?|hsla?)\(/i)
    expect(source).not.toMatch(/'(transparent|white|black)'/i)
  })

  it('names no Phosphor icon and imports no other icon library', () => {
    expect(source).not.toMatch(/phosphor/i)
    expect(source).not.toMatch(
      /\b(ForkKnife|CarProfile|Heartbeat|FilmSlate|HouseLine|ChatTeardropText|PencilSimple|TrendUp|TrendDown|WarningCircle|SunHorizon)\b/
    )
    expect(source).not.toMatch(/\bBank\b(?! statement)/)

    const iconLibraries = [...source.matchAll(/from '([^']*icon[^']*)'/gi)].map((match) => match[1])
    expect(iconLibraries).toEqual([])
    expect(source).toContain("from 'lucide-react-native'")
  })

  it('gives the ten categories one slot each, covering every theme slot', () => {
    const slots = Object.values(CATEGORIES).map((category) => category.slot)
    expect(slots).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(slots).toHaveLength(light.categories.length)
  })

  it('gives every category and source an icon component', () => {
    for (const { icon } of [...Object.values(CATEGORIES), ...Object.values(SOURCES)]) {
      expect(icon).toBeDefined()
    }
    for (const state of paceStates) {
      expect(PACE_ICON[state]).toBeDefined()
    }
  })

  // 23-Home-empty draws a sparkle; the hero-state board's sunrise was not chosen.
  it('marks a fresh month with the sparkle of 23-Home-empty', () => {
    expect(PACE_ICON.fresh).toBe(Sparkles)
  })

  it('keys the sources by values of transactions.source', () => {
    for (const key of Object.keys(SOURCES)) {
      expect(TRANSACTION_SOURCES).toContain(key)
    }
  })

  describe.each(Object.entries(themes))('in %s', (_, theme) => {
    const themeColors = Object.values(theme.colors)

    it.each(Object.keys(CATEGORIES) as CategoryKey[])('reads %s from its theme slot', (key) => {
      expect(categoryColors(theme, key)).toBe(theme.categories[CATEGORIES[key].slot])
    })

    it('reads a colour slot by its number, wrapping past the last slot', () => {
      expect(slotColors(theme, 0)).toBe(theme.categories[0])
      expect(slotColors(theme, 9)).toBe(theme.categories[9])
      expect(slotColors(theme, 10)).toBe(theme.categories[0])
      expect(slotColors(theme, 13)).toBe(theme.categories[3])
      expect(slotColors(theme, -1)).toBe(theme.categories[9])
    })

    it.each(paceStates)('takes every %s pill colour from the theme', (state) => {
      const { text, icon, border, fill } = paceColors(theme, state)
      const colors = fill === undefined ? [text, icon, border] : [text, icon, border, fill]
      for (const color of colors) {
        expect(themeColors).toContain(color)
      }
    })

    it('fills only the under, ahead and over pills', () => {
      expect(paceStates.filter((state) => paceColors(theme, state).fill !== undefined)).toEqual([
        'under',
        'ahead',
        'over',
      ])
    })

    it('ends the arc in warning when ahead and danger when over', () => {
      expect(gaugeEndColor(theme, 'ahead')).toBe(theme.colors.warning)
      expect(gaugeEndColor(theme, 'over')).toBe(theme.colors.danger)
      for (const state of ['fresh', 'under', 'on'] as const) {
        expect(gaugeEndColor(theme, state)).toBe(theme.colors.gaugeEnd)
      }
    })
  })
})
