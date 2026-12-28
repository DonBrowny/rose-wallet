import { COFFEE_SHOT, FAILED_SHOT, GREEN_SHOT, LONG_SHOT, NIGHT_SHOT, SMUDGED_SHOT } from '@/gallery/sample-screenshots'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ScreenshotCard } from './screenshot-card'

const noop = () => {}

const meta = {
  title: 'Molecules/ScreenshotCard',
  component: ScreenshotCard,
  args: { ...COFFEE_SHOT, footnote: 'Kept encrypted on this phone' },
  parameters: { controls: { include: ['heading', 'footnote'] } },
} satisfies Meta<typeof ScreenshotCard>

export default meta

type Story = StoryObj<typeof meta>

/** Change the heading and the line under the image in the controls panel. */
export const Playground: Story = {}

/** What the sheet and Expense detail draw: kept, with Open, with no amount read, and with only the status marked. */
export const Forms: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='opens the whole image (82)'>
        <ScreenshotCard
          {...args}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='no amount read (80)'>
        <ScreenshotCard
          {...SMUDGED_SHOT}
          heading='Your screenshot'
        />
      </StorySection>
      <StorySection title='what told it (81)'>
        <ScreenshotCard {...FAILED_SHOT} />
      </StorySection>
    </StoryScroll>
  ),
}

/** Receipts of apps in their dark theme, near-black and with a green header: the marks are as clear as on a white one. */
export const DarkReceipts: Story = {
  render: () => (
    <StoryScroll>
      <ScreenshotCard {...NIGHT_SHOT} />
      <ScreenshotCard {...GREEN_SHOT} />
    </StoryScroll>
  ),
}

/** At rest and pressed. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='default'>
        <ScreenshotCard
          {...args}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='pressed'>
        <ScreenshotCard
          {...args}
          onPress={noop}
          showPressed
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Long values in the 320 dp a phone of 360 dp leaves, and marks at the edge of the crop. */
export const Narrow: Story = {
  render: () => (
    <StoryScroll>
      <View style={storyStyles.narrow}>
        <ScreenshotCard
          {...LONG_SHOT}
          heading='Added to this expense'
          footnote='Kept encrypted on this phone'
          onPress={noop}
        />
        <ScreenshotCard
          {...COFFEE_SHOT}
          crop={{ x: 375, y: 114, width: 398, height: 226 }}
        />
      </View>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  narrow: {
    width: 320,
    gap: theme.spacing.md,
  },
}))
