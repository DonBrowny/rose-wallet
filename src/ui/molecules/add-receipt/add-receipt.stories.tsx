import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { AddReceiptRow, AddReceiptTile } from './add-receipt'

const noop = () => {}

const meta = {
  title: 'Molecules/AddReceipt',
  component: AddReceiptRow,
  args: { onPress: noop },
  parameters: { controls: { include: ['optional', 'showPressed'] } },
} satisfies Meta<typeof AddReceiptRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The row on an expense (86) and on a new one (96), and the tile after the previews (88, 97), at rest and pressed. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      {[false, true].map((showPressed) => (
        <StorySection
          key={String(showPressed)}
          title={showPressed ? 'pressed' : 'default'}
        >
          <AddReceiptRow
            onPress={noop}
            showPressed={showPressed}
          />
          <AddReceiptRow
            optional
            onPress={noop}
            showPressed={showPressed}
          />
          <StoryRow>
            <AddReceiptTile
              size='square'
              room={2}
              onPress={noop}
              showPressed={showPressed}
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}
