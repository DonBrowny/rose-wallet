import { FIVE_RECEIPTS, FRONT, WARRANTY } from '@/gallery/sample-receipts'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ReceiptDrafts } from './receipt-drafts'

const noop = () => {}
const TWO = [FRONT.receipt, WARRANTY.receipt]

const meta = {
  title: 'Molecules/ReceiptDrafts',
  component: ReceiptDrafts,
  args: { receipts: TWO, adding: 0, onAdd: noop, onTakeOff: noop },
  parameters: { controls: { include: ['adding'] } },
} satisfies Meta<typeof ReceiptDrafts>

export default meta

type Story = StoryObj<typeof meta>

/** Change how many are being made ready in the controls panel. */
export const Playground: Story = {}

/** None (96), two (97), while one is being made ready, and five in the 320 dp a phone of 360 dp leaves. */
export const Forms: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='none (96)'>
        <ReceiptDrafts
          {...args}
          receipts={[]}
        />
      </StorySection>
      <StorySection title='two (97)'>
        <ReceiptDrafts {...args} />
      </StorySection>
      <StorySection title='being made ready'>
        <ReceiptDrafts
          {...args}
          adding={1}
        />
      </StorySection>
      <StorySection title='five, 320 wide'>
        <View style={storyStyles.narrow}>
          <ReceiptDrafts
            {...args}
            receipts={FIVE_RECEIPTS}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create({
  narrow: {
    width: 320,
  },
})
