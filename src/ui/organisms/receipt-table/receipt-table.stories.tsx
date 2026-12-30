import { FRONT, INVOICE } from '@/gallery/sample-receipts'
import type { ReceiptPaper } from '@/types/receipt'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { ReceiptTable } from './receipt-table'

const pagesOf = (paper: ReceiptPaper) => (paper.status === 'ready' ? paper.pages : [])

const meta = {
  title: 'Organisms/ReceiptTable',
  component: ReceiptTable,
  args: { pages: pagesOf(FRONT.paper), accessibilityLabel: 'Receipt, a photo, added 12 December 2026' },
  parameters: { controls: { include: [] } },
  decorators: [
    (Story) => (
      <View style={{ height: 480 }}>
        <Story />
      </View>
    ),
  ],
} satisfies Meta<typeof ReceiptTable>

export default meta

type Story = StoryObj<typeof meta>

/** Drag it, pinch it or tap it twice. */
export const Playground: Story = {}

export const Pages: Story = {
  args: { pages: pagesOf(INVOICE.paper), accessibilityLabel: 'Receipt, a PDF of 2 pages, added 12 December 2026' },
}
