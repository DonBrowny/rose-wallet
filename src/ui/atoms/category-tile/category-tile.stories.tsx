import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryTile } from './category-tile'
import type { CategoryTileSize } from './category-tile.styles'

const keys = Object.keys(CATEGORIES) as CategoryKey[]
const sizes: CategoryTileSize[] = [34, 36, 38, 42, 46]

const meta = {
  title: 'Atoms/CategoryTile',
  component: CategoryTile,
  args: {
    icon: CATEGORIES.food.icon,
    slot: CATEGORIES.food.slot,
    size: 36,
  },
  argTypes: {
    icon: { control: false },
    slot: { control: { type: 'number', min: 0, max: 9, step: 1 } },
    size: { control: 'select', options: sizes },
  },
} satisfies Meta<typeof CategoryTile>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The ten colour pairs, icon on tint, with each category's name under its tile, as on the Atoms board. */
export const Palette: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.palette}>
        {keys.map((key) => (
          <View
            key={key}
            style={storyStyles.cell}
          >
            <CategoryTile
              {...CATEGORIES[key]}
              size={38}
            />
            <Text
              variant='meta'
              tone='subtle'
              align='center'
            >
              {CATEGORIES[key].label}
            </Text>
          </View>
        ))}
      </View>
    </StoryScroll>
  ),
}

/** Every size the screens draw. */
export const Sizes: Story = {
  render: () => (
    <StoryScroll>
      {sizes.map((size) => (
        <StorySection
          key={size}
          title={`${size} dp`}
        >
          <StoryRow>
            {keys.slice(0, 4).map((key) => (
              <CategoryTile
                key={key}
                {...CATEGORIES[key]}
                size={size}
              />
            ))}
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  palette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: theme.spacing.md,
    columnGap: theme.spacing.xs,
  },
  cell: {
    width: 88,
    alignItems: 'center',
    gap: 7,
  },
}))
