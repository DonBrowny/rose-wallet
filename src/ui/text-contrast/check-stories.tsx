import { drawnTexts } from '@/test-utils/text-contrast'
import { themes, type ThemeName } from '@/theme/themes'
import { composeStories } from '@storybook/react'
import { act, cleanup, render, screen } from '@testing-library/react-native'
import { readdirSync } from 'fs'
import path from 'path'
import type { ComponentType } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

// WCAG AA for text, and the design's rule for all text in every theme (DESIGN_SPEC.md, section 2).
const MIN_RATIO = 4.5

/** Text allowed under 4.5:1, each with its reason and the least it may have. Disabled controls are exempt already. */
const ALLOWED: { files: string[]; stories: RegExp; ratio: number; reason: string }[] = [
  {
    files: ['organisms/manual-entry-view'],
    stories: /^(Empty|NamingNoAmount|Playground)$/,
    ratio: 3,
    reason: 'The empty 0 of the amount is 52 dp high: large text needs 3:1 (amountPlaceholder).',
  },
  {
    files: ['molecules/amount-field', 'organisms/screenshot-sheet'],
    stories: /^(Forms|NoAmount|Playground)$/,
    ratio: 3,
    reason: 'The empty 0 of the amount is 44 dp high: large text needs 3:1 (amountPlaceholder).',
  },
  {
    files: ['atoms/button', 'atoms/text-button'],
    stories: /^(States|WithIcon|Pressed)$/,
    ratio: 2.7,
    reason: 'Pressed: a button with no pressed fill of its own dims while the finger is on it.',
  },
  {
    files: [
      'category-manage-row',
      'expense-row',
      'merchant-row',
      'month-row',
      'screenshot-card',
      'settings-row',
      'toggle-row',
    ].map((name) => `molecules/${name}`),
    stories: /^(States|Danger)$/,
    ratio: 4,
    reason: 'Pressed: textSubtle on statePressedBg is 4.42:1 in Light and 4.09:1 in Extra dark (asked on issue 161).',
  },
]

const uiRoot = path.join(__dirname, '..')

function leastRatio(file: string, story: string): number {
  const allowed = ALLOWED.find(({ files, stories }) => files.includes(path.dirname(file)) && stories.test(story))
  return allowed?.ratio ?? MIN_RATIO
}

/**
 * Renders every story of src/ui in one theme and checks each string it draws against the colour behind it, so the pairs
 * are those the components really use. One theme per spec file: the Unistyles mock makes a stylesheet in the first
 * theme it knows, once, when its file is loaded.
 */
export function checkTextContrast(themeName: ThemeName): void {
  const theme = themes[themeName]
  const registry = (globalThis as unknown as { __UNISTYLES_MOCK_REGISTRY__: { themes: object } })
    .__UNISTYLES_MOCK_REGISTRY__
  registry.themes = { [themeName]: theme }

  const files = (readdirSync(uiRoot, { recursive: true }) as string[])
    .filter((file) => file.endsWith('.stories.tsx'))
    .sort()

  describe(`text contrast in ${theme.name}`, () => {
    it('finds the stories, and draws them in this theme', async () => {
      expect(files.length).toBeGreaterThan(100)

      const { Text } = jest.requireActual<typeof import('@/ui/atoms/text/text')>('@/ui/atoms/text/text')
      await render(<Text>Title</Text>)
      expect(drawnTexts(screen.container, theme.colors.bgScreen)).toMatchObject([{ color: theme.colors.textPrimary }])
    })

    it.each(files)('%s', async (file) => {
      const stories = composeStories(jest.requireActual(path.join(uiRoot, file)))
      const tooFaint: string[] = []

      for (const [name, Story] of Object.entries(stories as Record<string, ComponentType>)) {
        await render(<Story />, { wrapper: GestureHandlerRootView })
        await act(async () => {})
        for (const { text, color, ratio, disabled } of drawnTexts(screen.container, theme.colors.bgScreen)) {
          // A string with no colour (0) is a mistake in a disabled control too.
          if (ratio === 0 || (!disabled && ratio < leastRatio(file, name))) {
            tooFaint.push(`${name}: "${text}" in ${color} is ${ratio.toFixed(2)}:1`)
          }
        }
        await cleanup()
      }

      expect(tooFaint).toEqual([])
    })
  })
}
