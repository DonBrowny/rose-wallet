import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, type CategoryKey } from '@/theme/expense-tokens'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ProgressBar } from './progress-bar'

const meta = {
  title: 'Atoms/ProgressBar',
  component: ProgressBar,
  args: {
    value: 0.62,
    height: 4,
    over: false,
  },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 1.2, step: 0.01 } },
    height: { control: 'select', options: [2, 4] },
    over: { control: 'boolean' },
  },
} satisfies Meta<typeof ProgressBar>

export default meta

type Story = StoryObj<typeof meta>

// The share of each category in the Categories screen (design-handoff/html/screens/07-Categories.html).
const CATEGORY_SHARES: [CategoryKey, number][] = [
  ['home', 1],
  ['grocery', 0.7],
  ['bills', 0.61],
  ['travel', 0.57],
  ['food', 0.49],
  ['shop', 0.43],
  ['health', 0.36],
  ['fun', 0.11],
  ['gift', 0.25],
  ['edu', 0.8],
]

/** Change the props in the controls panel. */
export const Playground: Story = {
  decorators: [
    (Story) => (
      <View style={storyStyles.frame}>
        <Story />
      </View>
    ),
  ],
}

/** The budget bar under and over, with the text the Atoms board puts under it. */
export const Budget: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Under budget'>
        <ProgressBar
          value={0.62}
          accessibilityLabel='Budget used'
        />
        <Text
          variant='meta'
          tone='subtle'
        >
          62% of budget
        </Text>
      </StorySection>
      <StorySection title='Over budget'>
        <ProgressBar
          value={1.12}
          over
          accessibilityLabel='Budget used'
        />
        <Text
          variant='meta'
          style={storyStyles.over}
        >
          Over by ₹1,240
        </Text>
      </StorySection>
      <StorySection title='Import progress'>
        <ProgressBar
          value={0.55}
          accessibilityLabel='Import progress'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The 2 dp bar in each category's colour, as under the Home tiles and the Categories rows. */
export const Categories: Story = {
  render: () => (
    <StoryScroll>
      {CATEGORY_SHARES.map(([key, share]) => (
        <StorySection
          key={key}
          title={CATEGORIES[key].label}
        >
          <ProgressBar
            value={share}
            height={2}
            slot={CATEGORIES[key].slot}
          />
        </StorySection>
      ))}
      <StorySection title='Other and Uncategorized'>
        <ProgressBar
          value={0.3}
          height={2}
          slot={null}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Empty and full. */
export const Ends: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='0'>
        <ProgressBar value={0} />
      </StorySection>
      <StorySection title='1'>
        <ProgressBar value={1} />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  frame: {
    width: 220,
  },
  over: {
    color: theme.colors.dangerOnBg,
  },
}))
