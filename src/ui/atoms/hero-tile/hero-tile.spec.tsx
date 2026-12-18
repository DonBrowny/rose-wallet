import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { Lock } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { HeroTile } from './hero-tile'
import * as stories from './hero-tile.stories'
import type { HeroTileSize, HeroTileTone } from './hero-tile.styles'

const { Playground, Board, Tones } = composeStories(stories)

const colors = light.colors

async function renderTile(props: Partial<{ tone: HeroTileTone; size: HeroTileSize; accessibilityLabel: string }> = {}) {
  await render(
    <HeroTile
      testID='hero'
      icon={Lock}
      {...props}
    />
  )
  return {
    tile: StyleSheet.flatten(screen.getByTestId('hero', { includeHiddenElements: true }).props.style),
    icon: screen.getAllByTestId('hero-icon', { includeHiddenElements: true })[0],
  }
}

describe('HeroTile', () => {
  it('is a 52 dp brand tile with a brandEdge border and a 26 dp icon by default', async () => {
    const { tile, icon } = await renderTile()

    expect(tile).toMatchObject({
      width: 52,
      height: 52,
      borderRadius: light.radius.lg,
      borderWidth: 1,
      borderColor: colors.brandEdge,
      backgroundColor: colors.surfaceSelected,
    })
    expect(icon.props.stroke).toBe(colors.brandLink)
    expect(icon.props.width).toBe(26)
  })

  it.each([
    ['neutral', colors.surfaceInset, colors.textMuted],
    ['positive', colors.positiveFill, colors.positive],
    ['warning', colors.warningFill, colors.warningIcon],
  ] as const)('draws %s on its fill with no border', async (tone, fill, iconColor) => {
    const { tile, icon } = await renderTile({ tone, size: 56 })

    expect(tile).toMatchObject({ width: 56, height: 56, borderWidth: 0, backgroundColor: fill })
    expect(icon.props.stroke).toBe(iconColor)
  })

  it('is hidden from TalkBack without a label', async () => {
    await renderTile()

    expect(screen.queryByTestId('hero')).toBeNull()
  })

  it('is an image with a label when given one', async () => {
    await renderTile({ accessibilityLabel: 'Import finished' })

    expect(screen.getByRole('image', { name: 'Import finished' })).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Board', Board],
    ['Tones', Tones],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
