import { SUGGESTED_CATEGORIES } from '@/constants/categories'
import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import { Text } from '@/ui/atoms/text/text'
import {
  categoryLook,
  OTHER_LOOK,
  tokenLook,
  UNCATEGORIZED_LOOK,
  type CategoryLook,
} from '@/utils/category/category-look'
import { looksForNewCategories } from '@/utils/category/next-color-slot'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryTile } from './category-tile'
import type { CategoryTileSize } from './category-tile.styles'

const keys = Object.keys(CATEGORIES) as CategoryKey[]
const sizes: CategoryTileSize[] = [26, 36, 46]

/** The testID of a tile in the stories: "Personal Care" is "category-tile-personal-care". */
function storyTileID(name: string): string {
  return `category-tile-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
}

interface NamedLook {
  name: string
  look: CategoryLook
}

/** Looks for new categories with these names, given one after the other, as the app gives them. */
function looksFor(names: readonly string[]): (NamedLook & { slot: number })[] {
  return looksForNewCategories(names, []).map((look, index) => ({
    name: names[index],
    slot: look.colorSlot,
    look: categoryLook({ name: names[index], ...look }),
  }))
}

/** The names onboarding suggested before the redesign, with the looks a new user gets for them. */
const legacyLooks = looksFor(SUGGESTED_CATEGORIES)

/**
 * Twelve categories the app has no icon for, on the slots they get one after the other: the last two
 * wrap round to the first two colours, and the letter tells them apart.
 */
const letterLooks = looksFor([
  'Pets',
  'Dairy',
  'Kids',
  'Wine',
  'Taxes',
  'Insurance',
  'Maid',
  'Yoga',
  'Charity',
  'Office',
  'Zoo',
  'Books',
])

const neutralLooks: NamedLook[] = [
  { name: 'Other', look: OTHER_LOOK },
  { name: 'Uncategorized', look: UNCATEGORIZED_LOOK },
]

/** One of each kind, for the Sizes story. */
const sizeLooks: NamedLook[] = [
  { name: 'icon', look: tokenLook(CATEGORIES.food) },
  { name: 'letter', look: letterLooks[0].look },
  { name: 'other', look: OTHER_LOOK },
  { name: 'uncategorized', look: UNCATEGORIZED_LOOK },
]

interface CellProps extends NamedLook {
  caption?: string
  testID: string
}

/**
 * A 36 dp tile with a caption under it, as on the Atoms board. The tile is labelled so the Maestro
 * flow can find it by its testID: a tile with no label is hidden from TalkBack and from Maestro.
 */
function Cell({ name, look, caption, testID }: CellProps) {
  return (
    <View style={storyStyles.cell}>
      <CategoryTile
        look={look}
        accessibilityLabel={name}
        testID={testID}
      />
      <Text
        variant='meta'
        tone='subtle'
        align='center'
      >
        {caption ?? name}
      </Text>
    </View>
  )
}

const meta = {
  title: 'Atoms/CategoryTile',
  component: CategoryTile,
  args: {
    look: tokenLook(CATEGORIES.food),
    size: 36,
  },
  argTypes: {
    look: { control: 'object' },
    size: { control: 'select', options: sizes },
  },
} satisfies Meta<typeof CategoryTile>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The design's ten: each icon on its own colour pair, with the category's name under its tile. */
export const Palette: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.grid}>
        {keys.map((key) => (
          <Cell
            key={key}
            name={CATEGORIES[key].label}
            look={tokenLook(CATEGORIES[key])}
            testID={`category-tile-${key}`}
          />
        ))}
      </View>
    </StoryScroll>
  ),
}

/** The names onboarding suggested before the redesign, on the slots a new user gets for them. */
export const LegacyNames: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.grid}>
        {legacyLooks.map(({ name, look }) => (
          <Cell
            key={name}
            name={name}
            look={look}
            testID={storyTileID(name)}
          />
        ))}
      </View>
    </StoryScroll>
  ),
}

/** Categories with no icon show their first letter, each on the next colour. After ten, the colours repeat. */
export const Letters: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.grid}>
        {letterLooks.map(({ name, slot, look }) => (
          <Cell
            key={name}
            name={name}
            look={look}
            caption={`${name} · ${slot + 1}`}
            testID={storyTileID(name)}
          />
        ))}
      </View>
    </StoryScroll>
  ),
}

/** Other, and an expense with no category: no colour of their own. */
export const Neutral: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.grid}>
        {neutralLooks.map(({ name, look }) => (
          <Cell
            key={name}
            name={name}
            look={look}
            testID={storyTileID(name)}
          />
        ))}
      </View>
    </StoryScroll>
  ),
}

/**
 * The three sizes, with an icon, a letter, Other and Uncategorized: 26 in a form field, 36 in rows and lists, 46 at
 * the top of a screen.
 */
export const Sizes: Story = {
  render: () => (
    <StoryScroll>
      {sizes.map((size) => (
        <StorySection
          key={size}
          title={`${size} dp`}
        >
          <StoryRow>
            {sizeLooks.map(({ name, look }) => (
              <CategoryTile
                key={name}
                look={look}
                size={size}
                accessibilityLabel={`${name}, ${size} dp`}
                testID={`category-tile-${size}-${name}`}
              />
            ))}
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

interface ManageRow extends NamedLook {
  detail: string
}

/**
 * The rows of 72-Categories-manage, on the slots the design gives them (cat-N is slot N - 1). Personal care
 * keeps its Bath icon (the design draws a letter there). Dairy stands for a category whose icon the user
 * chose in the picker: the design's drop, Lucide Droplet.
 */
const manageYours: ManageRow[] = [
  { name: 'Pets', detail: '1 expense · letter avatar', look: categoryLook({ name: 'Pets', icon: null, colorSlot: 6 }) },
  {
    name: 'Personal care',
    detail: '12 expenses',
    look: categoryLook({ name: 'Personal care', icon: 'bath', colorSlot: 4 }),
  },
  {
    name: 'Dairy',
    detail: '6 expenses · icon chosen',
    look: categoryLook({ name: 'Dairy', icon: 'droplet', colorSlot: 2 }),
  },
]

const manageBuiltIn: ManageRow[] = (['food', 'grocery', 'travel', 'bills', 'shop'] as const).map((key, index) => ({
  name: CATEGORIES[key].label,
  detail: `${[84, 61, 52, 18, 23][index]} expenses`,
  look: tokenLook(CATEGORIES[key]),
}))

function ManageCard({ rows }: { rows: ManageRow[] }) {
  return (
    <View style={storyStyles.card}>
      {rows.map(({ name, detail, look }, index) => (
        <View
          key={name}
          style={[storyStyles.manageRow, index > 0 && storyStyles.manageDivider]}
        >
          <CategoryTile
            look={look}
            accessibilityLabel={name}
            testID={storyTileID(name)}
          />
          <View style={storyStyles.manageText}>
            <Text variant='body'>{name}</Text>
            <Text
              variant='meta'
              tone='subtle'
            >
              {detail}
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}

/**
 * The category list of 72-Categories-manage, for comparing with the design: letters and icons in the 36 dp
 * tile (the design's 34 dp tile is a design error, DESIGN-TODO item 13).
 */
export const ManageList: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Yours'>
        <ManageCard rows={manageYours} />
      </StorySection>
      <StorySection title='Built in'>
        <ManageCard rows={manageBuiltIn} />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  card: {
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface1,
    borderWidth: 1,
    borderColor: theme.colors.lineDefault,
    overflow: 'hidden',
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: 56,
  },
  manageDivider: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineSubtle,
  },
  manageText: {
    flex: 1,
    gap: 2,
  },
  grid: {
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
