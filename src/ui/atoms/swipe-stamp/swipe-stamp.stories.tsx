import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SwipeStamp } from './swipe-stamp'

const meta = {
  title: 'Atoms/SwipeStamp',
  component: SwipeStamp,
  args: {
    kind: 'add',
  },
  argTypes: {
    kind: { control: 'select', options: ['add', 'skip'] },
  },
} satisfies Meta<typeof SwipeStamp>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

export const Add: Story = { args: { kind: 'add' } }

export const Skip: Story = { args: { kind: 'skip' } }

/** Both stamps, side by side and in the top corners of a card, where the review screen draws them. */
export const OnACard: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='side by side'>
        <StoryRow>
          <SwipeStamp kind='add' />
          <SwipeStamp kind='skip' />
        </StoryRow>
      </StorySection>
      <StorySection title='swiped right · swiped left'>
        <Surface
          radius='lg'
          style={storyStyles.card}
        >
          <SwipeStamp
            kind='add'
            style={storyStyles.right}
          />
          <Text variant='headingXl'>₹642</Text>
          <Text variant='title'>Swiggy Instamart</Text>
        </Surface>
        <Surface
          radius='lg'
          style={storyStyles.card}
        >
          <SwipeStamp
            kind='skip'
            style={storyStyles.left}
          />
          <Text variant='headingXl'>₹642</Text>
          <Text variant='title'>Swiggy Instamart</Text>
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  card: {
    backgroundColor: theme.colors.surface2,
    paddingTop: 64,
    paddingBottom: theme.spacing.xl,
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.xs,
  },
  right: {
    position: 'absolute',
    top: theme.spacing.md,
    right: theme.spacing.md,
  },
  left: {
    position: 'absolute',
    top: theme.spacing.md,
    left: theme.spacing.md,
  },
}))
