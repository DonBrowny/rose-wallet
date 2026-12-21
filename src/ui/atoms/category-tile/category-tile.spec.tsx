import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import {
  categoryLook,
  OTHER_LOOK,
  tokenLook,
  UNCATEGORIZED_LOOK,
  type CategoryLook,
} from '@/utils/category/category-look'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { getIcon } from '@/test-utils/host-queries'
import { Bath, CircleDashed, Droplet, ReceiptIndianRupee, Shapes } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { CategoryTile } from './category-tile'
import * as stories from './category-tile.stories'
import { CATEGORY_TILE_ICON_SIZE, CATEGORY_TILE_LETTER_VARIANT, type CategoryTileSize } from './category-tile.styles'

const { Playground, Palette, LegacyNames, Letters, Neutral, Sizes, ManageList } = composeStories(stories)

const keys = Object.keys(CATEGORIES) as CategoryKey[]
const sizes: CategoryTileSize[] = [26, 36, 46]
const hidden = { includeHiddenElements: true }

async function renderTile(
  props: Partial<{ look: CategoryLook; size: CategoryTileSize; accessibilityLabel: string }> = {}
) {
  await render(
    <CategoryTile
      testID='tile'
      look={props.look ?? tokenLook(CATEGORIES.food)}
      size={props.size}
      accessibilityLabel={props.accessibilityLabel}
    />
  )
  return {
    tile: StyleSheet.flatten(screen.getByTestId('tile', hidden).props.style),
    icon: screen.queryAllByTestId('tile-icon', hidden)[0],
    letter: screen.queryByTestId('tile-letter', hidden),
  }
}

describe('CategoryTile', () => {
  describe('an icon', () => {
    it.each(keys)('draws %s in the colour pair of its slot', async (key) => {
      const { slot } = CATEGORIES[key]
      const { tile, icon, letter } = await renderTile({ look: tokenLook(CATEGORIES[key]) })

      expect(tile.backgroundColor).toBe(light.categories[slot].tint)
      expect(icon.props.stroke).toBe(light.categories[slot].icon)
      expect(letter).toBeNull()
    })

    it('is 36 dp with the tile corner by default', async () => {
      const { tile, icon } = await renderTile()

      expect(tile).toMatchObject({ width: 36, height: 36, borderRadius: light.radius.tile })
      expect(icon.props.width).toBe(17)
    })

    it('is 26 dp with a 14 dp icon and radius.sm in the small size, for a form field', async () => {
      const { tile, icon } = await renderTile({ size: 26 })

      expect(tile).toMatchObject({ width: 26, height: 26, borderRadius: light.radius.sm })
      expect(icon.props.width).toBe(14)
    })

    it('is 46 dp with a 22 dp icon and the tile corner in the large size', async () => {
      const { tile, icon } = await renderTile({ size: 46 })

      expect(tile).toMatchObject({ width: 46, height: 46, borderRadius: light.radius.tile })
      expect(icon.props.width).toBe(22)
    })

    it.each(sizes)('draws the %s dp tile with the icon size the screens give it', async (size) => {
      const { tile, icon } = await renderTile({ size })

      expect(tile).toMatchObject({ width: size, height: size })
      expect(icon.props.width).toBe(CATEGORY_TILE_ICON_SIZE[size])
    })

    it.each([36, 46] as const)('rounds the %s dp tile with the tile corner', async (size) => {
      const { tile } = await renderTile({ size })

      expect(tile.borderRadius).toBe(light.radius.tile)
    })

    it('wraps a slot past the last one round to the first', async () => {
      const { tile } = await renderTile({ look: { ...tokenLook(CATEGORIES.food), slot: 10 } })

      expect(tile.backgroundColor).toBe(light.categories[0].tint)
    })

    it('draws the icon a stored key names', async () => {
      const { icon } = await renderTile({ look: categoryLook({ name: 'Rides', icon: 'car', colorSlot: 4 }) })

      expect(icon.props.stroke).toBe(light.categories[4].icon)
    })
  })

  describe('a letter', () => {
    const pets = categoryLook({ name: 'pets', icon: null, colorSlot: 6 })

    it('draws the first letter, in capitals, in the colour pair of its slot', async () => {
      const { tile, icon, letter } = await renderTile({ look: pets })

      expect(icon).toBeUndefined()
      expect(letter).toHaveTextContent('P')
      expect(tile.backgroundColor).toBe(light.categories[6].tint)
      expect(StyleSheet.flatten(letter?.props.style).color).toBe(light.categories[6].icon)
    })

    it.each([
      [26, 12],
      [36, 16],
      [46, 20],
    ] as const)('draws the letter in the display font at 500 in the %s dp tile, %s high', async (size, fontSize) => {
      const { letter } = await renderTile({ look: pets, size })

      expect(StyleSheet.flatten(letter?.props.style)).toMatchObject({
        fontFamily: light.fonts.display[500],
        fontSize,
        textAlign: 'center',
      })
    })

    it('is round at 20 dp, for a chip', async () => {
      const { tile, letter } = await renderTile({ look: pets, size: 20 })

      expect(tile).toMatchObject({ width: 20, height: 20, borderRadius: light.radius.chip })
      expect(StyleSheet.flatten(letter?.props.style).fontSize).toBe(12)
    })

    it.each(sizes)('draws the letter in the %s dp tile with its type token', async (size) => {
      const { letter } = await renderTile({ look: pets, size })

      expect(StyleSheet.flatten(letter?.props.style).fontSize).toBe(
        typography[CATEGORY_TILE_LETTER_VARIANT[size]].fontSize
      )
    })

    it('wraps a slot past the last one round to the first', async () => {
      const { tile } = await renderTile({ look: categoryLook({ name: 'Zoo', icon: null, colorSlot: 11 }) })

      expect(tile.backgroundColor).toBe(light.categories[1].tint)
    })
  })

  describe('the neutral look', () => {
    it.each([
      ['Other', OTHER_LOOK, Shapes],
      ['Uncategorized', UNCATEGORIZED_LOOK, CircleDashed],
    ])('draws %s as an outline: no fill, a 1 dp categoryNeutral border and icon', async (_, look, glyph) => {
      const { tile, icon, letter } = await renderTile({ look })

      expect(look.icon).toBe(glyph)
      expect(tile).toMatchObject({
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: light.categoryNeutral.border,
      })
      expect(icon.props.stroke).toBe(light.categoryNeutral.icon)
      expect(letter).toBeNull()
    })

    it.each(sizes)('is as big as a filled tile at %s dp, with the same corner and icon', async (size) => {
      const filled = await renderTile({ size })
      const filledIconSize = filled.icon.props.width
      await screen.unmount()
      const neutral = await renderTile({ look: OTHER_LOOK, size })

      expect(filled.tile.borderWidth).toBe(0)
      expect(neutral.tile).toMatchObject({ width: size, height: size, borderRadius: filled.tile.borderRadius })
      expect(neutral.tile.boxSizing ?? 'border-box').toBe('border-box')
      expect(neutral.icon.props.width).toBe(filledIconSize)
    })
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
    ['LegacyNames', LegacyNames],
    ['Letters', Letters],
    ['Neutral', Neutral],
    ['Sizes', Sizes],
    ['ManageList', ManageList],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })

  it('shows all ten colour pairs in the Palette story', async () => {
    await render(<Palette />)

    for (const key of keys) {
      expect(screen.getByRole('image', { name: CATEGORIES[key].label })).toBeTruthy()
      expect(screen.getByTestId(`category-tile-${key}`)).toBeTruthy()
    }
  })

  it('shows the eight old onboarding names with icons, each on its own colour', async () => {
    await render(<LegacyNames />)

    const tiles = [
      'transportation',
      'food',
      'groceries',
      'vegetables',
      'fruits',
      'utilities',
      'entertainment',
      'personal-care',
    ].map((name) => StyleSheet.flatten(screen.getByTestId(`category-tile-${name}`).props.style))
    expect(screen.queryAllByTestId(/-letter$/, hidden)).toHaveLength(0)
    expect(new Set(tiles.map((tile) => tile.backgroundColor)).size).toBe(8)
  })

  it('shows twelve letters in the Letters story, the last two on the first two colours', async () => {
    await render(<Letters />)

    expect(screen.getAllByTestId(/-letter$/, hidden)).toHaveLength(12)
    const colour = (name: string) =>
      StyleSheet.flatten(screen.getByTestId(`category-tile-${name}`).props.style).backgroundColor
    expect(colour('zoo')).toBe(colour('pets'))
    expect(colour('books')).toBe(colour('dairy'))
    expect(colour('pets')).not.toBe(colour('dairy'))
  })

  it('shows Other and Uncategorized in the Neutral story', async () => {
    await render(<Neutral />)

    expect(screen.getByTestId('category-tile-other')).toBeTruthy()
    expect(screen.getByTestId('category-tile-uncategorized')).toBeTruthy()
  })

  it('shows each kind at each size in the Sizes story', async () => {
    await render(<Sizes />)

    for (const size of sizes) {
      for (const kind of ['icon', 'letter', 'other', 'uncategorized']) {
        expect(screen.getByTestId(`category-tile-${size}-${kind}`)).toBeTruthy()
      }
      for (const kind of ['other', 'uncategorized']) {
        expect(StyleSheet.flatten(screen.getByTestId(`category-tile-${size}-${kind}`).props.style)).toMatchObject({
          backgroundColor: 'transparent',
          borderWidth: 1,
        })
      }
    }
  })

  it('draws Personal care with Bath, Dairy with Droplet and Bills with the rupee receipt in the ManageList story', async () => {
    await render(<ManageList />)

    expect(getIcon(Bath, screen.getByTestId('category-tile-personal-care'))).toBeTruthy()
    expect(getIcon(Droplet, screen.getByTestId('category-tile-dairy'))).toBeTruthy()
    expect(getIcon(ReceiptIndianRupee, screen.getByTestId('category-tile-bills'))).toBeTruthy()
  })
})
