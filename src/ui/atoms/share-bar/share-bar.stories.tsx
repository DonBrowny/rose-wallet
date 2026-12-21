import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ShareBar } from './share-bar'
import type { SharePart } from './share-bar.styles'

function parts(entries: [CategoryKey, number][]): SharePart[] {
  return entries.map(([key, value]) => ({ slot: CATEGORIES[key].slot, value }))
}

// The split on the Categories screen (design-handoff/html/screens/07-Categories.html), in rupees.
const CATEGORIES_SCREEN = parts([
  ['home', 9000],
  ['grocery', 6340],
  ['bills', 5499],
  ['travel', 5165],
  ['food', 4400],
  ['shop', 3840],
  ['health', 3200],
  ['fun', 976],
])

// The split on the Atoms board, which leaves 10% of the track empty.
const BOARD = parts([
  ['home', 24],
  ['bills', 16],
  ['grocery', 14],
  ['food', 12],
  ['travel', 11],
  ['shop', 8],
  ['health', 5],
])

const ALL_TEN = parts((Object.keys(CATEGORIES) as CategoryKey[]).map((key) => [key, 10]))

const meta = {
  title: 'Atoms/ShareBar',
  component: ShareBar,
  args: {
    parts: CATEGORIES_SCREEN,
    height: 6,
  },
  argTypes: {
    parts: { control: false },
    total: { control: 'number' },
    height: { control: 'select', options: [6, 8] },
  },
} satisfies Meta<typeof ShareBar>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The split of the Categories screen, the board's split with a total, and all ten colours. */
export const Splits: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Categories screen · 6 dp'>
        <ShareBar parts={CATEGORIES_SCREEN} />
      </StorySection>
      <StorySection title='Atoms board · 8 dp · total of 100'>
        <ShareBar
          parts={BOARD}
          total={100}
          height={8}
        />
      </StorySection>
      <StorySection title='All ten colours'>
        <ShareBar parts={ALL_TEN} />
      </StorySection>
      <StorySection title='With Other or Uncategorized'>
        <ShareBar
          parts={[
            { slot: CATEGORIES.home.slot, value: 3 },
            { slot: null, value: 2 },
            { slot: CATEGORIES.food.slot, value: 1 },
          ]}
        />
      </StorySection>
      <StorySection title='One category'>
        <ShareBar parts={parts([['food', 1]])} />
      </StorySection>
      <StorySection title='Nothing spent'>
        <ShareBar parts={[]} />
      </StorySection>
    </StoryScroll>
  ),
}
