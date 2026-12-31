import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ScanDueBanner } from './scan-due-banner'

const noop = () => {}

const meta = {
  title: 'Molecules/ScanDueBanner',
  component: ScanDueBanner,
  args: { ago: '5 days ago', onScan: noop, onLater: noop },
  argTypes: { ago: { control: 'text' } },
  parameters: { hideFullScreenButton: true },
} satisfies Meta<typeof ScanDueBanner>

export default meta

type Story = StoryObj<typeof meta>

/** 102: the last scan was 5 days ago. */
export const Playground: Story = {}

/** The counts in days and weeks, and the longest one, on a phone 360 dp wide: the title wraps. */
export const Counts: Story = {
  render: () => (
    <StoryScroll>
      {['3 days ago', '2 weeks ago', 'over a year ago'].map((ago) => (
        <StorySection
          key={ago}
          title={ago}
        >
          <View style={{ width: 320 }}>
            <ScanDueBanner
              ago={ago}
              onScan={noop}
              onLater={noop}
            />
          </View>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}
