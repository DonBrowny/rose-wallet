import { ADDED, LONG, NOW } from '@/gallery/sample-scan'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ScanAddedRow, toScanAddedSpend } from './scan-added-row'

const noop = () => {}

const meta = {
  title: 'Molecules/ScanAddedRow',
  component: ScanAddedRow,
  args: {
    testID: 'added',
    spend: toScanAddedSpend(ADDED[0]),
    now: NOW,
    onPress: noop,
    action: 'move',
    onAction: noop,
  },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof ScanAddedRow>

export default meta

type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** A short name, and at 320 dp a name and a category that wrap beside a large amount. */
export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='regular'>
        <ScanAddedRow {...args} />
        <ScanAddedRow
          {...args}
          spend={toScanAddedSpend(ADDED[3])}
        />
      </StorySection>
      <StorySection title='long, 320 dp'>
        <View style={{ width: 320 }}>
          <ScanAddedRow
            {...args}
            spend={toScanAddedSpend(LONG)}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
