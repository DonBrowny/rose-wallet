import { FRONT, INVOICE, LONG_BILL, WARRANTY, WIDE_TICKETS } from '@/gallery/sample-receipts'
import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ReceiptThumb } from './receipt-thumb'
import type { ReceiptThumbSize } from './receipt-thumb.styles'

const sizes: ReceiptThumbSize[] = ['card', 'square', 'strip']
const papers = [FRONT, INVOICE, WARRANTY, LONG_BILL, WIDE_TICKETS].map(({ receipt }) => receipt)

const meta = {
  title: 'Atoms/ReceiptThumb',
  component: ReceiptThumb,
  args: { kind: FRONT.receipt.kind, image: FRONT.receipt.image, size: 'square' },
  argTypes: { size: { control: 'select', options: ['square', 'strip'] } },
  parameters: { controls: { include: ['size'] } },
} satisfies Meta<typeof ReceiptThumb>

export default meta

type Story = StoryObj<typeof meta>

/** Change the size in the controls panel. */
export const Playground: Story = {}

/** A photo, a PDF, a card, a very long bill, a very wide PDF, and one that is not read yet, in each size. */
export const Sizes: Story = {
  render: () => (
    <StoryScroll>
      {sizes.map((size) => (
        <StorySection
          key={size}
          title={size}
        >
          <StoryRow>
            {papers.map(({ id, kind, image }) => (
              <View
                key={id}
                style={size === 'card' ? storyStyles.place : undefined}
              >
                <ReceiptThumb
                  kind={kind}
                  image={image}
                  size={size}
                />
              </View>
            ))}
            <View style={size === 'card' ? storyStyles.place : undefined}>
              <ReceiptThumb
                kind='pdf'
                image={null}
                size={size}
              />
            </View>
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create({
  // As wide as in the card on a phone of 360 dp.
  place: {
    width: 51,
  },
})
