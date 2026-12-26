import { ADDED, LONG, NOW } from '@/gallery/sample-scan'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ScanAddedRow } from './scan-added-row'

const noop = () => {}

const meta = {
  title: 'Molecules/ScanAddedRow',
  component: ScanAddedRow,
  args: { testID: 'added', expense: ADDED[0], now: NOW, onPress: noop, onMoveToReview: noop },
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
          expense={ADDED[3]}
        />
      </StorySection>
      <StorySection title='long, 320 dp'>
        <View style={{ width: 320 }}>
          <ScanAddedRow
            {...args}
            expense={LONG}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}
