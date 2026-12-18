import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryTile } from './category-tile'
import * as stories from './category-tile.stories'
import { CATEGORY_TILE_ICON_SIZE, type CategoryTileSize } from './category-tile.styles'

const { Playground, Palette, Sizes } = composeStories(stories)

const keys = Object.keys(CATEGORIES) as CategoryKey[]

async function renderTile(props: Partial<{ slot: number; size: CategoryTileSize; accessibilityLabel: string }> = {}) {
  await render(
    <CategoryTile
      testID='tile'
      icon={CATEGORIES.food.icon}
      slot={props.slot ?? 0}
      size={props.size}
      accessibilityLabel={props.accessibilityLabel}
    />
  )
  return {
    tile: StyleSheet.flatten(screen.getByTestId('tile', { includeHiddenElements: true }).props.style),
    icon: screen.getAllByTestId('tile-icon', { includeHiddenElements: true })[0],
  }
}

describe('CategoryTile', () => {
  it.each(keys)('draws %s in the colour pair of its slot', async (key) => {
    const { slot } = CATEGORIES[key]
    const { tile, icon } = await renderTile({ slot })

    expect(tile.backgroundColor).toBe(light.categories[slot].tint)
    expect(icon.props.stroke).toBe(light.categories[slot].icon)
  })

  it('is 36 dp with the tile corner by default', async () => {
    const { tile, icon } = await renderTile()

    expect(tile).toMatchObject({ width: 36, height: 36, borderRadius: light.radius.tile })
    expect(icon.props.width).toBe(17)
  })

  it.each([34, 36, 38, 42, 46] as const)(
    'draws the %s dp tile with the icon size the screens give it',
    async (size) => {
      const { tile, icon } = await renderTile({ size })

      expect(tile).toMatchObject({ width: size, height: size })
      expect(icon.props.width).toBe(CATEGORY_TILE_ICON_SIZE[size])
    }
  )

  it('wraps a slot past the last one round to the first', async () => {
    expect((await renderTile({ slot: 10 })).tile.backgroundColor).toBe(light.categories[0].tint)
  })

  it('is hidden from TalkBack without a label', async () => {
    await renderTile()

    expect(screen.queryByTestId('tile')).toBeNull()
  })

  it('is an image with a label when given one', async () => {
    await renderTile({ accessibilityLabel: 'Food & dining' })

    expect(screen.getByRole('image', { name: 'Food & dining' })).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Palette', Palette],
    ['Sizes', Sizes],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })

  it('shows all ten colour pairs in the Palette story', async () => {
    await render(<Palette />)

    for (const key of keys) {
      expect(screen.getByText(CATEGORIES[key].label)).toBeTruthy()
    }
  })
})
